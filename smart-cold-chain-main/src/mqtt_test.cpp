#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <Preferences.h>
#include <esp_sntp.h>
#include <esp_system.h>
#include <esp_timer.h>
#include <mbedtls/x509.h>
#include <sys/time.h>
#include <time.h>
#include "mqtt_test_protocol.h"
#include "wifi_secrets.h"
#include "mqtt_test_secrets.h"

#ifndef MQTT_TEST_WITH_TEMPERATURE
#define MQTT_TEST_WITH_TEMPERATURE 0
#endif
#if MQTT_TEST_WITH_TEMPERATURE
#include "mqtt_test_temperature.h"
static constexpr const char *NVS_NAMESPACE = "mqtt-temp-v1";
#else
static constexpr const char *NVS_NAMESPACE = "mqtt-test";
#endif

static constexpr uint8_t RELAY_PIN = 32;
static constexpr uint8_t RELAY_OFF_LEVEL = HIGH;  // Current active-low logic; feedback not measured.
static constexpr const char *TELEMETRY_TOPIC = "devices/CT-001/telemetry";
static constexpr const char *STATUS_TOPIC = "devices/CT-001/status";
static constexpr const char *SYNC_TOPIC = "devices/CT-001/sync-acks";
static constexpr uint64_t MAX_SAFE_INTEGER = 9007199254740991ULL;
static const IPAddress BROKER_IP(192, 168, 1, 40);

// PubSubClient can reconnect a dropped transport itself. Keep that fallback named and verified too.
class NamedTlsClient final : public WiFiClientSecure {
 public:
  using WiFiClientSecure::connect;
  int connect(IPAddress ip, uint16_t port) override {
    return WiFiClientSecure::connect(ip, port, MqttTest::tlsServerName(), MQTT_TEST_CA_PEM, nullptr, nullptr);
  }
};
NamedTlsClient tls;
PubSubClient mqtt(tls);
Preferences storage;
static char bootId[37] = {};
static char messageId[37] = {};
static bool halted = false;
static bool timeReady = false;
static bool hadWifi = false;
static bool ntpWarned = false;
static bool attempted = false;
static bool acknowledged = false;
static bool currentAttempt = false;
static bool ackWarned = false;
static uint32_t wifiRetryAt = 0;
static uint32_t connectTriedAt = 0;
static uint32_t ntpStartedAt = 0;
static uint32_t publishedAt = 0;

static void halt(const char *reason) {
  halted = true;
  Serial.printf("[STOP] %s; GPIO32 stays HIGH\n", reason);
  // Close TLS directly; a failed pre-MQTT test must not write even a DISCONNECT packet.
  tls.stop();
}

static void uuid(char out[37]) {
  uint8_t bytes[16];
  esp_fill_random(bytes, sizeof(bytes));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  snprintf(out, 37, "%02x%02x%02x%02x-%02x%02x-%02x%02x-%02x%02x-%02x%02x%02x%02x%02x%02x",
           bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5], bytes[6], bytes[7],
           bytes[8], bytes[9], bytes[10], bytes[11], bytes[12], bytes[13], bytes[14], bytes[15]);
}

static size_t encode(const JsonDocument &d, char *out, size_t capacity) {
  const size_t required = measureJson(d);
  if (d.overflowed() || required >= capacity) return 0;
  return serializeJson(d, out, capacity);
}

static void onMessage(char *topic, byte *payload, unsigned int length) {
  if (strcmp(topic, SYNC_TOPIC) != 0 || !attempted || acknowledged || length > 768) return;
  JsonDocument d;
  if (deserializeJson(d, payload, length) || !MqttTest::matchesSyncAck(d, messageId)) return;
  acknowledged = true;
  const bool saved = storage.putBool("acked", true) == 1;
  Serial.printf("[SYNC-ACK] message_id=%s committed; saved=%s\n", messageId, saved ? "yes" : "no");
}

static void wifiEvent(WiFiEvent_t event, WiFiEventInfo_t info) {
  if (event == ARDUINO_EVENT_WIFI_STA_DISCONNECTED) {
    Serial.printf("[WiFi] disconnected reason_code=%u\n", static_cast<unsigned>(info.wifi_sta_disconnected.reason));
  }
}

static bool reserveSession(uint64_t &sequence) {
  timeval now = {};
  if (gettimeofday(&now, nullptr) != 0 || now.tv_sec <= 1700000000) return false;
  const uint64_t clockMs = static_cast<uint64_t>(now.tv_sec) * 1000 + now.tv_usec / 1000;
  const uint64_t previous = storage.getULong64("session_seq", 0);
  if (previous >= MAX_SAFE_INTEGER || clockMs > MAX_SAFE_INTEGER) return false;
  sequence = previous + 1 > clockMs ? previous + 1 : clockMs;
  return storage.putULong64("session_seq", sequence) == sizeof(sequence);
}

static bool connectMqtt() {
  mqtt.disconnect();
  tls.stop();
  // This exact overload separates TCP destination from the verified TLS identity.
  Serial.printf("[TLS] connecting 192.168.1.40:8883; verify_name=%s\n", MqttTest::tlsServerName());
  if (!tls.connect(BROKER_IP, 8883, MqttTest::tlsServerName(), MQTT_TEST_CA_PEM, nullptr, nullptr)) {
    char error[160] = {};
    const int code = tls.lastError(error, sizeof(error));
    Serial.printf("[TLS] rejected/failed code=%d detail=%s\n", code, error);
#if MQTT_TEST_BAD_TLS_NAME
    if (code == MBEDTLS_ERR_X509_CERT_VERIFY_FAILED) {
      halt("negative target: certificate rejected; compare with a successful good-name run");
    } else {
      Serial.println("[NEGATIVE] inconclusive transport/TLS error; not proof of name rejection");
    }
#endif
    return false;
  }
  Serial.println("[TLS] verified CA and server identity");
#if MQTT_TEST_BAD_TLS_NAME
  halt("FAIL: wrong TLS name unexpectedly accepted; no MQTT sent");
  return false;
#endif
  uint64_t session;
  if (!reserveSession(session)) { halt("cannot persist session sequence"); return false; }
  char connectionId[37];
  uuid(connectionId);
  char will[512];
  JsonDocument d;
  MqttTest::buildStatus(d, bootId, connectionId, session, "offline");
  if (!encode(d, will, sizeof(will))) { halt("offline status encoding failed"); return false; }
  const String clientId = String("mqtt-test-") + connectionId;
  // PubSubClient reuses the already-verified transport. Never reconnect it without this TLS preconnect.
  if (!mqtt.connect(clientId.c_str(), MQTT_TEST_USERNAME, MQTT_TEST_PASSWORD,
                    STATUS_TOPIC, 1, true, will, true)) {
    Serial.printf("[MQTT] login failed rc=%d\n", mqtt.state());
    tls.stop();
    return false;
  }
  Serial.println("[MQTT] CT-001 connected");
  if (!mqtt.subscribe(SYNC_TOPIC, 1)) {
    Serial.println("[MQTT] sync-acks subscribe write failed");
    mqtt.disconnect(); tls.stop(); return false;
  }
  d.clear();
  MqttTest::buildStatus(d, bootId, connectionId, session, "online");
  char online[512];
  const size_t length = encode(d, online, sizeof(online));
  if (!length || !mqtt.publish(STATUS_TOPIC, reinterpret_cast<const uint8_t *>(online), length, true)) {
    Serial.println("[MQTT] online status write failed");
    mqtt.disconnect(); tls.stop(); return false;
  }
  Serial.println("[STATUS] online written; sync-acks subscribed (delivery confirmed only by matching ACK)");
  return true;
}

static void publishOnce() {
  if (attempted) return;
  const time_t now = time(nullptr);
  if (!timeReady || now <= 1700000000) { halt("no synchronized clock"); return; }
#if MQTT_TEST_WITH_TEMPERATURE
  MqttTest::TemperatureSample temperature;
  if (!MqttTest::pollTemperature(temperature)) return;
  if (temperature.valid) {
    Serial.printf("[DS18B20] GPIO=%u temperature_c=%.4f (measured)\n", MqttTest::temperatureGpio(), temperature.celsius);
  } else {
    Serial.printf("[DS18B20] GPIO=%u temperature_c=null error=%s\n", MqttTest::temperatureGpio(), temperature.status);
  }
#endif
  tm utc;
  gmtime_r(&now, &utc);
  char timestamp[32];
  strftime(timestamp, sizeof(timestamp), "%Y-%m-%dT%H:%M:%SZ", &utc);
  uuid(messageId);
  JsonDocument d;
  MqttTest::buildTelemetry(d, bootId, messageId, static_cast<uint64_t>(esp_timer_get_time()) / 1000, timestamp);
#if MQTT_TEST_WITH_TEMPERATURE
  MqttTest::applyTemperature(d, temperature);
#endif
  char payload[1536];
  const size_t length = encode(d, payload, sizeof(payload));
  if (!length) { halt("telemetry encoding failed"); return; }
  // Persist BEFORE the single publish call. No replay, even if a write or ACK is ambiguous.
  if (storage.putString("message_id", messageId) != 36 || storage.putBool("acked", false) != 1
      || storage.putBool("attempted", true) != 1) {
    halt("cannot persist one-shot gate; no telemetry sent"); return;
  }
  attempted = true;
  currentAttempt = true;
  publishedAt = millis();
  const bool written = mqtt.publish(TELEMETRY_TOPIC, reinterpret_cast<const uint8_t *>(payload), length, false);
  Serial.printf("[TELEMETRY] one attempt message_id=%s retain=false write=%s; wait for sync-ack\n",
                messageId, written ? "yes" : "no/uncertain");
}

void setup() {
  digitalWrite(RELAY_PIN, RELAY_OFF_LEVEL);
  pinMode(RELAY_PIN, OUTPUT);
  Serial.begin(115200);
  Serial.printf("[BOOT] MQTT test; GPIO32=HIGH commanded OFF, feedback not measured; IDF=%s\n", esp_get_idf_version());
  if (strcmp(MQTT_TEST_USERNAME, MqttTest::DEVICE_CODE) != 0) { halt("credential identity mismatch"); return; }
  if (!storage.begin(NVS_NAMESPACE, false)) { halt("NVS unavailable"); return; }
  attempted = storage.getBool("attempted", false);
  acknowledged = storage.getBool("acked", false);
  if (attempted) {
    // Preferences::getString(char*) returns the NVS length INCLUDING the terminator.
    if (storage.getString("message_id", messageId, sizeof(messageId)) != sizeof(messageId)) { halt("invalid persisted one-shot ID"); return; }
    Serial.printf("[ONESHOT] already attempted message_id=%s ack_recorded=%s; no resend after reset\n",
                  messageId, acknowledged ? "yes" : "no");
  }
#if MQTT_TEST_WITH_TEMPERATURE
  Serial.printf("[TEMP-TEST] DS18B20 GPIO=%u from config; NVS=%s\n", MqttTest::temperatureGpio(), NVS_NAMESPACE);
  if (!attempted) MqttTest::beginTemperature();
#endif
  tls.setCACert(MQTT_TEST_CA_PEM);
  tls.setTimeout(5);
  tls.setHandshakeTimeout(8);
  mqtt.setServer(BROKER_IP, 8883);
  mqtt.setCallback(onMessage);
  if (!mqtt.setBufferSize(2048)) { halt("MQTT buffer allocation failed"); return; }
  mqtt.setKeepAlive(30);
  WiFi.onEvent(wifiEvent);
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  wifiRetryAt = millis();
}

void loop() {
  if (halted) { delay(100); return; }
  const uint32_t now = millis();
  const bool connected = WiFi.status() == WL_CONNECTED;
  if (!connected) {
    hadWifi = false;
    if (now - wifiRetryAt >= 15000) { wifiRetryAt = now; WiFi.reconnect(); Serial.println("[WiFi] reconnecting"); }
    delay(50); return;
  }
  if (!hadWifi) {
    Serial.printf("[WiFi] IP=%s gateway=%s RSSI=%d dBm\n", WiFi.localIP().toString().c_str(),
                  WiFi.gatewayIP().toString().c_str(), WiFi.RSSI());
    configTime(0, 0, "pool.ntp.org", "time.google.com");
    ntpStartedAt = now; ntpWarned = false; hadWifi = true;
    Serial.println("[NTP] waiting for synchronized time before TLS");
  }
  if (!timeReady) {
    if (sntp_get_sync_status() == SNTP_SYNC_STATUS_COMPLETED && time(nullptr) > 1700000000) {
      timeReady = true;
      uuid(bootId);
      Serial.println("[NTP] synchronized; TLS enabled");
    } else {
      if (!ntpWarned && now - ntpStartedAt >= 30000) { ntpWarned = true; Serial.println("[NTP] still not synchronized; no TLS/MQTT sent"); }
      delay(50); return;
    }
  }
  if (!mqtt.connected()) {
    if (!connectTriedAt || now - connectTriedAt >= 5000) { connectTriedAt = now; connectMqtt(); }
  }
  if (!halted && mqtt.connected()) {
    mqtt.loop();
    if (mqtt.connected()) publishOnce();
    if (currentAttempt && !acknowledged && !ackWarned && millis() - publishedAt >= 15000) {
      ackWarned = true;
      Serial.printf("[SYNC-ACK] not received message_id=%s; no automatic resend\n", messageId);
    }
  }
  delay(10);
}
