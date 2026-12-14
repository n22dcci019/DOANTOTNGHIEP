#include <Arduino.h>
#include <ArduinoJson.h>
#include <Preferences.h>
#include <PubSubClient.h>
#include <atomic>
#include <cmath>
#include <driver/gpio.h>
#include <esp_system.h>
#include <esp_timer.h>
#include <sys/time.h>
#include <time.h>

#include "config.h"
#include "ct001_door.h"
#include "ct001_relay.h"
#include "mqtt_test_protocol.h"
#include "mqtt_test_secrets.h"
#include "mqtt_test_temperature.h"

#if NET_MODE == 1
  #define TINY_GSM_MODEM_A7672X
  #define TINY_GSM_RX_BUFFER 1024
  #include <TinyGsmClient.h>
#else
  #include <WiFi.h>
  #include <WiFiClientSecure.h>
  #include <esp_sntp.h>
  #include "wifi_secrets.h"
#endif

static constexpr const char *TELEMETRY_TOPIC = "devices/CT-001/telemetry";
static constexpr const char *STATUS_TOPIC = "devices/CT-001/status";
static constexpr const char *EVENTS_TOPIC = "devices/CT-001/events";
static constexpr const char *COMMANDS_TOPIC = "devices/CT-001/commands";
static constexpr const char *COMMAND_ACKS_TOPIC = "devices/CT-001/command-acks";
static constexpr const char *SYNC_TOPIC = "devices/CT-001/sync-acks";
static constexpr uint64_t SAMPLE_INTERVAL_MS = 10000ULL;

#if NET_MODE == 1
static HardwareSerial SerialAT(1);
static TinyGsm modem(SerialAT);
static TinyGsmClientSecure simTls(modem);
static PubSubClient mqtt(simTls);
static bool modemReady = false, simCertLoaded = false;
static uint64_t simRetryAt = 0;
#else
class NamedTlsClient final : public WiFiClientSecure {
 public:
  using WiFiClientSecure::connect;
  bool connectBroker(const char *host, uint16_t port, const char *verifyName, IPAddress &resolvedIp) {
    if (!resolvedIp.fromString(host) && !WiFi.hostByName(host, resolvedIp)) return false;
    return WiFiClientSecure::connect(resolvedIp, port, verifyName, MQTT_TEST_CA_PEM, nullptr, nullptr) != 0;
  }
  int connect(const char *host, uint16_t port) override {
    IPAddress ip;
    const char *verifyName = MqttTest::tlsServerName(host, MQTT_TLS_SERVER_NAME);
    return connectBroker(host, port, verifyName, ip) ? 1 : 0;
  }
  int connect(IPAddress ip, uint16_t port) override {
    const char *verifyName = MqttTest::tlsServerName(MQTT_BROKER_HOST, MQTT_TLS_SERVER_NAME);
    return WiFiClientSecure::connect(ip, port, verifyName, MQTT_TEST_CA_PEM, nullptr, nullptr);
  }
};

static NamedTlsClient tls;
static PubSubClient mqtt(tls);
static bool hadWifi = false;
static uint64_t wifiRetryAt = 0;
#endif

static Preferences storage;
static Ct001Relay::RelayController relayCtrl;
static std::atomic<bool> timeReady{false};
static bool ntpLogged = false, tempSampling = false;
static char bootId[37] = {}, connectionId[37] = {};
static uint64_t sessionSeq = 0, sequenceNo = 0;
static uint64_t connectRetryAt = 0, nextSampleAt = 0;
static MqttTest::TemperatureSample lastTemp = MqttTest::temperatureError("not_sampled");
static Ct001Door::DoorSample lastDoor = Ct001Door::doorError("not_sampled");

static bool hasPendingAck = false;
static Ct001Relay::AckRecord pendingAck = {};
static bool pendingControlEvent = false;
static bool immediateTelemetryNeeded = false;

static uint64_t monotonicMs() { return static_cast<uint64_t>(esp_timer_get_time()) / 1000ULL; }

static void applyRelayPin(bool on) {
  digitalWrite(Ct001Relay::RELAY_PIN, on ? Ct001Relay::RELAY_ON_LEVEL : Ct001Relay::RELAY_OFF_LEVEL);
}

static void uuid(char out[37]) {
  uint8_t b[16];
  esp_fill_random(b, sizeof(b));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  std::snprintf(out, 37,
                "%02x%02x%02x%02x-%02x%02x-%02x%02x-%02x%02x-%02x%02x%02x%02x%02x%02x",
                b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7],
                b[8], b[9], b[10], b[11], b[12], b[13], b[14], b[15]);
}

static size_t encode(const JsonDocument &d, char *out, size_t capacity) {
  if (d.overflowed() || measureJson(d) >= capacity) return 0;
  return serializeJson(d, out, capacity);
}

static bool reserveSession() {
  timeval now = {};
  if (gettimeofday(&now, nullptr) != 0 || now.tv_sec <= 1700000000) return false;
  const uint64_t clockMs = static_cast<uint64_t>(now.tv_sec) * 1000ULL + now.tv_usec / 1000ULL;
  const uint64_t previous = storage.getULong64("session_seq", 0);
  if (previous >= 9007199254740991ULL || clockMs > 9007199254740991ULL) return false;
  sessionSeq = previous + 1 > clockMs ? previous + 1 : clockMs;
  return storage.putULong64("session_seq", sessionSeq) == sizeof(sessionSeq);
}

static void onMessage(char *topic, byte *bytes, unsigned int length) {
  if (std::strcmp(topic, SYNC_TOPIC) == 0 && length <= 768) {
    JsonDocument d;
    if (deserializeJson(d, bytes, length)) return;
    const char *msgId = d["message_id"] | "";
    if (msgId[0]) Serial.printf("[SYNC-ACK] message_id=%s committed\n", msgId);
    return;
  }

  if (std::strcmp(topic, COMMANDS_TOPIC) == 0 && length <= 1024) {
    JsonDocument cmd;
    if (deserializeJson(cmd, bytes, length)) return;
    char ackId[37];
    uuid(ackId);
    const time_t nowSec = time(nullptr);
    const bool clockOk = timeReady.load() && nowSec > 1700000000;
    const uint64_t nowMs = monotonicMs();
    bool stateChanged = false, configChanged = false;
    Ct001Relay::AckRecord ack;
    if (!relayCtrl.handleCommand(cmd, clockOk, static_cast<int64_t>(nowSec), nowMs,
                                 lastTemp, ackId, ack, stateChanged, configChanged)) {
      return;
    }

    applyRelayPin(relayCtrl.relayOn);
    if (configChanged) {
      storage.putFloat("t_min", relayCtrl.targetMin);
      storage.putFloat("t_max", relayCtrl.targetMax);
      storage.putInt("cfg_ver", relayCtrl.configVersionNo);
      storage.putBool("has_cfg", true);
    }

    // Queue MQTT publishes to loop() so we never publish inside PubSubClient's RX callback.
    pendingAck = ack;
    hasPendingAck = true;
    if (stateChanged || std::strcmp(ack.result, "applied") == 0) {
      pendingControlEvent = true;
      immediateTelemetryNeeded = true;
    }
    Serial.printf("[CMD] id=%s result=%s reason=%s relay=%s mode=%s\n",
                  ack.commandId, ack.result, ack.reason[0] ? ack.reason : "none",
                  relayCtrl.relayOn ? "on" : "off", relayCtrl.manualMode ? "manual" : "auto");
  }
}

static bool connectMqtt() {
  mqtt.disconnect();
#if NET_MODE == 1
  simTls.stop();
#else
  tls.stop();
  const char *verifyName = MqttTest::tlsServerName(MQTT_BROKER_HOST, MQTT_TLS_SERVER_NAME);
  IPAddress brokerIp;
  if (!brokerIp.fromString(MQTT_BROKER_HOST) && !WiFi.hostByName(MQTT_BROKER_HOST, brokerIp)) {
    Serial.printf("[DNS] resolve failed host=%s\n", MQTT_BROKER_HOST);
    return false;
  }
  if (!tls.connect(brokerIp, MQTT_BROKER_PORT, verifyName, MQTT_TEST_CA_PEM, nullptr, nullptr)) {
    char err[160] = {};
    const int code = tls.lastError(err, sizeof(err));
    Serial.printf("[TLS] failed code=%d detail=%s\n", code, err);
    return false;
  }
#endif
  if (!reserveSession()) return false;
  uuid(connectionId);
  JsonDocument d;
  MqttTest::buildStatus(d, bootId, connectionId, sessionSeq, "offline");
  char will[512];
  if (!encode(d, will, sizeof(will))) return false;
  const String clientId = String("ct001-live-") + connectionId;
  if (!mqtt.connect(clientId.c_str(), MQTT_TEST_USERNAME, MQTT_TEST_PASSWORD,
                    STATUS_TOPIC, 1, true, will, true)) {
    Serial.printf("[MQTT] login failed rc=%d\n", mqtt.state());
#if NET_MODE == 1
    simTls.stop();
#else
    tls.stop();
#endif
    return false;
  }
  if (!mqtt.subscribe(SYNC_TOPIC, 1) || !mqtt.subscribe(COMMANDS_TOPIC, 1)) {
    mqtt.disconnect();
#if NET_MODE == 1
    simTls.stop();
#else
    tls.stop();
#endif
    return false;
  }
  d.clear();
  MqttTest::buildStatus(d, bootId, connectionId, sessionSeq, "online");
  char online[512];
  const size_t len = encode(d, online, sizeof(online));
  if (!len || !mqtt.publish(STATUS_TOPIC, reinterpret_cast<const uint8_t *>(online), len, true)) {
    mqtt.disconnect();
#if NET_MODE == 1
    simTls.stop();
#else
    tls.stop();
#endif
    return false;
  }
  Serial.println("[MQTT] CT-001 connected (commands + sync-acks subscribed)");
  immediateTelemetryNeeded = true;
  return true;
}

static void publishPendingAck() {
  if (!hasPendingAck || !mqtt.connected()) return;
  JsonDocument d;
  d["schema_version"] = 1;
  d["device_code"] = MqttTest::DEVICE_CODE;
  d["ack_id"] = pendingAck.ackId;
  d["command_id"] = pendingAck.commandId;
  d["result"] = pendingAck.result;
  if (pendingAck.reason[0]) d["reason"] = pendingAck.reason;
  else d["reason"] = nullptr;
  if (pendingAck.hasRetryAfter) d["retry_after_seconds"] = pendingAck.retryAfterSeconds;
  else d["retry_after_seconds"] = nullptr;

  char bytes[512];
  const size_t len = encode(d, bytes, sizeof(bytes));
  if (len && mqtt.publish(COMMAND_ACKS_TOPIC, reinterpret_cast<const uint8_t *>(bytes), len, false)) {
    hasPendingAck = false;
  }
}

static void publishControlEvent() {
  if (!pendingControlEvent || !mqtt.connected() || !timeReady.load()) return;
  const time_t nowSec = time(nullptr);
  if (nowSec <= 1700000000) return;
  char ts[32];
  Ct001Relay::formatIsoUtc(static_cast<int64_t>(nowSec), ts);
  char eventId[37];
  uuid(eventId);
  JsonDocument d;
  d["schema_version"] = 1;
  d["device_code"] = MqttTest::DEVICE_CODE;
  d["event_id"] = eventId;
  d["type"] = "device_control_changed";
  d["measured_at"] = ts;
  d["payload"]["relay_state"] = relayCtrl.relayOn ? "on" : "off";
  d["payload"]["control_mode"] = relayCtrl.manualMode ? "manual" : "auto";
  d["payload"]["monotonic_ms"] = monotonicMs();
  char bytes[512];
  const size_t len = encode(d, bytes, sizeof(bytes));
  if (len && mqtt.publish(EVENTS_TOPIC, reinterpret_cast<const uint8_t *>(bytes), len, false)) {
    pendingControlEvent = false;
  }
}

static void publishTelemetry(const MqttTest::TemperatureSample &sample,
                             const Ct001Door::DoorSample &door) {
  const time_t nowSec = time(nullptr);
  if (!timeReady.load() || nowSec <= 1700000000 || !mqtt.connected()) return;
  char ts[32];
  Ct001Relay::formatIsoUtc(static_cast<int64_t>(nowSec), ts);
  char messageId[37];
  uuid(messageId);

  JsonDocument d;
  MqttTest::buildTelemetry(d, bootId, messageId, monotonicMs(), ts);
  d["sequence_no"] = ++sequenceNo;
  if (relayCtrl.hasConfigVersion) d["config_version_no"] = relayCtrl.configVersionNo;
  else d["config_version_no"] = nullptr;
  d["control_mode"] = relayCtrl.manualMode ? "manual" : "auto";
  if (relayCtrl.manualMode && relayCtrl.hasManualDeadline && relayCtrl.manualExpiresUtcSec > 0) {
    char exp[32];
    Ct001Relay::formatIsoUtc(relayCtrl.manualExpiresUtcSec, exp);
    d["manual_expires_at"] = exp;
  } else {
    d["manual_expires_at"] = nullptr;
  }
  MqttTest::applyTemperature(d, sample);
  Ct001Door::applyDoor(d, door);
  MqttTest::applyRelayState(d, relayCtrl.relayOn);
  d["sensor_status"]["target_min"] = relayCtrl.targetMin;
  d["sensor_status"]["target_max"] = relayCtrl.targetMax;

  char bytes[1536];
  const size_t len = encode(d, bytes, sizeof(bytes));
  if (len) {
    const bool ok = mqtt.publish(TELEMETRY_TOPIC, reinterpret_cast<const uint8_t *>(bytes), len, false);
    Serial.printf("[TELEMETRY] seq=%llu temp=%s door=%s dist_cm=%s relay=%s mode=%s write=%s\n",
                  static_cast<unsigned long long>(sequenceNo),
                  sample.valid ? String(sample.celsius, 2).c_str() : sample.status,
                  door.valid ? (door.doorOpen ? "open" : "closed") : door.status,
                  door.valid ? String(door.distanceCm, 1).c_str() : "n/a",
                  relayCtrl.relayOn ? "on" : "off",
                  relayCtrl.manualMode ? "manual" : "auto",
                  ok ? "yes" : "no");
  }
}

#if NET_MODE == 1
static bool syncTimeFromSim() {
  modem.NTPServerSync("pool.ntp.org", 0);
  int year = 0, month = 0, day = 0, hour = 0, minute = 0, second = 0;
  float tzHours = 0.0f;
  if (!modem.getNetworkTime(&year, &month, &day, &hour, &minute, &second, &tzHours) || year < 2024) {
    return false;
  }
  struct tm t = {};
  t.tm_year = year - 1900;
  t.tm_mon = month - 1;
  t.tm_mday = day;
  t.tm_hour = hour;
  t.tm_min = minute;
  t.tm_sec = second;
  const time_t localEpoch = mktime(&t);
  const time_t utcEpoch = localEpoch - static_cast<time_t>(std::lround(tzHours * 3600.0f));
  if (utcEpoch <= 1700000000) return false;
  timeval tv = {utcEpoch, 0};
  settimeofday(&tv, nullptr);
  timeReady.store(true);
  return true;
}

static void serviceTransport() {
  const uint64_t now = monotonicMs();
  if (!modemReady || !modem.isGprsConnected()) {
    if (now < simRetryAt) return;
    simRetryAt = now + 10000ULL;
    timeReady.store(false);
    ntpLogged = false;
    simTls.stop();
    if (!modem.testAT(2000)) {
      Serial.println("[SIM] A7682S init...");
      if (!modem.init()) {
        Serial.println("[SIM] modem.init() failed (check UART16/17 & power)");
        modemReady = false;
        return;
      }
    }
    if (modem.getSimStatus() != SIM_READY) {
      Serial.println("[SIM] SIM card not ready");
      modemReady = false;
      return;
    }
    if (!modem.isNetworkConnected() && !modem.waitForNetwork(15000L)) {
      Serial.println("[SIM] 4G network registration timeout");
      modemReady = false;
      return;
    }
    if (!modem.gprsConnect(APN, "", "")) {
      Serial.printf("[SIM] gprsConnect failed (APN=%s)\n", APN);
      modemReady = false;
      return;
    }
    modemReady = true;
    Serial.printf("[SIM] A7682S 4G connected; IP=%s CSQ=%d\n",
                  modem.getLocalIP().c_str(), modem.getSignalQuality());
    if (!simCertLoaded) {
      if (modem.addCertificate("\"ca.pem\"", MQTT_TEST_CA_PEM,
                               static_cast<uint16_t>(std::strlen(MQTT_TEST_CA_PEM)))) {
        simTls.setCertificate("\"ca.pem\"");
        simCertLoaded = true;
        Serial.println("[SIM] CA certificate loaded");
      } else {
        Serial.println("[SIM] CA upload failed; continuing TLS without pinned CA");
      }
    }
  }
  if (!timeReady.load()) {
    if (now >= simRetryAt) {
      simRetryAt = now + 5000ULL;
      syncTimeFromSim();
    }
    if (!timeReady.load()) return;
  }
  if (!ntpLogged) { ntpLogged = true; Serial.println("[NTP] SIM clock synchronized; TLS enabled"); }
  if (!mqtt.connected() && (!connectRetryAt || now >= connectRetryAt)) {
    connectMqtt();
    connectRetryAt = monotonicMs() + 5000ULL;
  }
  if (mqtt.connected()) mqtt.loop();
}
#else
static void serviceTransport() {
  const uint64_t now = monotonicMs();
  if (WiFi.status() != WL_CONNECTED) {
    if (hadWifi) { tls.stop(); Serial.println("[WiFi] disconnected"); }
    hadWifi = false;
    timeReady.store(false);
    if (now - wifiRetryAt >= 15000ULL) { wifiRetryAt = now; WiFi.reconnect(); }
    return;
  }
  if (!hadWifi) {
    hadWifi = true;
    timeReady.store(false);
    ntpLogged = false;
    Serial.printf("[WiFi] IP=%s RSSI=%d\n", WiFi.localIP().toString().c_str(), WiFi.RSSI());
    configTime(0, 0, "pool.ntp.org", "time.google.com", "time.cloudflare.com");
  }
  if (!timeReady.load()) return;
  if (!ntpLogged) { ntpLogged = true; Serial.println("[NTP] synchronized; TLS enabled"); }
  if (!mqtt.connected() && (!connectRetryAt || now >= connectRetryAt)) {
    connectMqtt();
    connectRetryAt = monotonicMs() + 5000ULL;
  }
  if (mqtt.connected()) mqtt.loop();
}
#endif

void setup() {
  gpio_hold_dis(GPIO_NUM_32);
  gpio_deep_sleep_hold_dis();
  applyRelayPin(false);
  pinMode(Ct001Relay::RELAY_PIN, OUTPUT);

  Serial.begin(115200);
  Serial.println("[BOOT] CT-001 live firmware; GPIO32=LOW (OFF, Active-HIGH)");
  uuid(bootId);

  if (storage.begin("ct001-live", false)) {
    const bool hasCfg = storage.getBool("has_cfg", false);
    const float tMin = storage.getFloat("t_min", CT001_DEFAULT_MIN);
    const float tMax = storage.getFloat("t_max", CT001_DEFAULT_MAX);
    const int32_t ver = storage.getInt("cfg_ver", 0);
    relayCtrl.loadConfig(tMin, tMax, hasCfg && ver > 0, ver);
  }

  MqttTest::beginTemperature();
  Ct001Door::beginDoor();
#if NET_MODE == 1
  SerialAT.begin(115200, SERIAL_8N1, PIN_SIM_RX, PIN_SIM_TX);
  Serial.printf("[SIM] A7682S UART ready (RX=%d TX=%d APN=%s)\n", PIN_SIM_RX, PIN_SIM_TX, APN);
#else
  tls.setCACert(MQTT_TEST_CA_PEM);
  tls.setTimeout(5);
  tls.setHandshakeTimeout(12);
  sntp_set_time_sync_notification_cb([](timeval *t) {
    timeReady.store(t && t->tv_sec > 1700000000);
  });
  WiFi.mode(WIFI_STA);
  WiFi.setTxPower(WIFI_POWER_11dBm);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
#endif
  mqtt.setServer(MQTT_BROKER_HOST, MQTT_BROKER_PORT);
  mqtt.setCallback(onMessage);
  mqtt.setBufferSize(2048);
  mqtt.setKeepAlive(30);
  mqtt.setSocketTimeout(5);
}

void loop() {
  serviceTransport();

  if (mqtt.connected()) {
    publishPendingAck();
    publishControlEvent();
  }

  const uint64_t now = monotonicMs();
  if (!tempSampling && now >= nextSampleAt) {
    nextSampleAt = now + SAMPLE_INTERVAL_MS;
    tempSampling = true;
    MqttTest::restartTemperature();
  }

  if (tempSampling) {
    MqttTest::TemperatureSample sample;
    if (MqttTest::pollTemperature(sample)) {
      tempSampling = false;
      lastTemp = sample;
      lastDoor = Ct001Door::readDoor();
      if (relayCtrl.evaluateAuto(now, lastTemp)) {
        applyRelayPin(relayCtrl.relayOn);
        pendingControlEvent = true;
      }
      if (mqtt.connected() && timeReady.load()) {
        publishTelemetry(lastTemp, lastDoor);
        immediateTelemetryNeeded = false;
      }
    }
  } else if (immediateTelemetryNeeded && mqtt.connected() && timeReady.load()) {
    publishTelemetry(lastTemp, lastDoor);
    immediateTelemetryNeeded = false;
  }

  delay(10);
}
