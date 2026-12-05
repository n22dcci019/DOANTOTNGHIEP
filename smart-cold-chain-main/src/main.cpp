// Cold-chain monitor - ESP32 firmware
// Sensors: DS18B20, DHT22, NEO-6M, reed switch | SD buffer | MQTT (Mosquitto) | TEC control
//
// Kiến trúc:
//   loop()   (core 1): đọc cảm biến + GPS, đánh giá cảnh báo, điều khiển TEC, đẩy Reading vào queue
//   netTask  (core 0): quản lý WiFi/4G + MQTT, publish, ghi SD khi mất mạng, đồng bộ lại khi có mạng
// => Mất mạng/đang kết nối 4G không làm gián đoạn việc lấy mẫu.

#include <Arduino.h>
#include <WiFi.h>
#include <SPI.h>
#include <SD.h>
#include <Preferences.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <DHT.h>
#include <TinyGPSPlus.h>
#include <sys/time.h>
#include <time.h>
#include "config.h"

#if NET_MODE == 1
  #define TINY_GSM_MODEM_SIM7600
  #define TINY_GSM_RX_BUFFER 1024
  #include <TinyGsmClient.h>
  HardwareSerial SerialAT(1);
  TinyGsm modem(SerialAT);
  TinyGsmClient netClient(modem);
#else
  WiFiClient netClient;
#endif

// ---------------------------------------------------------------- types
enum AlertLevel : uint8_t { AL_OK, AL_LOW, AL_HIGH, AL_CRITICAL, AL_DOOR, AL_SENSOR };
static const char* ALERT_NAME[] = {"ok", "temp_low", "temp_high", "temp_critical", "door_open", "sensor_fail"};

struct Reading {
  uint32_t ts;
  float temp, hum;
  double lat, lon;
  float speed;
  bool gpsFix, door;
  uint8_t tec;
  AlertLevel alert;
};
struct AlertEvt { uint32_t ts; AlertLevel level; float temp; };
struct Config { float setpoint, tempMin, tempMax, tempCritical; };

// ---------------------------------------------------------------- globals
PubSubClient mqtt(netClient);
OneWire oneWire(PIN_DS18B20);
DallasTemperature ds(&oneWire);
DHT dht(PIN_DHT, DHT22);
TinyGPSPlus gps;
HardwareSerial SerialGPS(2);
Preferences prefs;

Config cfg;
bool sdOk = false;
bool hasBacklog = false;
uint32_t flushPos = 0;
volatile bool callRequest = false;
volatile bool dumpRequest = false;

QueueHandle_t readQ, alertQ;
String tTelemetry, tStatus, tAlert, tCmd, tCfg, tAck;

// ---------------------------------------------------------------- config (NVS)
void loadConfig() {
  prefs.begin("coldchain", true);
  cfg.setpoint     = prefs.getFloat("sp",   DEFAULT_SETPOINT);
  cfg.tempMin      = prefs.getFloat("min",  DEFAULT_TEMP_MIN);
  cfg.tempMax      = prefs.getFloat("max",  DEFAULT_TEMP_MAX);
  cfg.tempCritical = prefs.getFloat("crit", DEFAULT_TEMP_CRITICAL);
  prefs.end();
}
void saveConfig() {
  prefs.begin("coldchain", false);
  prefs.putFloat("sp", cfg.setpoint);
  prefs.putFloat("min", cfg.tempMin);
  prefs.putFloat("max", cfg.tempMax);
  prefs.putFloat("crit", cfg.tempCritical);
  prefs.end();
}

// ---------------------------------------------------------------- time
uint32_t nowEpoch() {
  time_t t = time(nullptr);
  return t > 1700000000 ? (uint32_t)t : 0;   // 0 = chưa có giờ hợp lệ
}
// Giờ từ GPS (UTC): dùng được cả khi chạy 4G / không có NTP
void syncTimeFromGPS() {
  if (nowEpoch() > 0) return;
  if (gps.date.isValid() && gps.time.isValid() && gps.date.year() >= 2024) {
    struct tm t = {};
    t.tm_year = gps.date.year() - 1900;
    t.tm_mon  = gps.date.month() - 1;
    t.tm_mday = gps.date.day();
    t.tm_hour = gps.time.hour();
    t.tm_min  = gps.time.minute();
    t.tm_sec  = gps.time.second();
    struct timeval tv = { mktime(&t), 0 };   // TZ mặc định của ESP32 là UTC
    settimeofday(&tv, nullptr);
    Serial.println("[TIME] set from GPS");
  }
}

// ---------------------------------------------------------------- JSON
static float r2(float v) { return roundf(v * 100.0f) / 100.0f; }

size_t buildJson(const Reading& r, bool buffered, char* out, size_t cap) {
  JsonDocument d;
  d["device_id"] = DEVICE_ID;
  d["ts"] = r.ts;
  if (isnan(r.temp)) d["temp"] = nullptr; else d["temp"] = r2(r.temp);
  if (isnan(r.hum))  d["hum"]  = nullptr; else d["hum"]  = r2(r.hum);
  d["door"] = r.door ? 1 : 0;
  d["gps_fix"] = r.gpsFix;
  if (r.gpsFix) { d["lat"] = r.lat; d["lon"] = r.lon; d["speed"] = r2(r.speed); }
  d["tec"] = r.tec;
  d["alert"] = ALERT_NAME[r.alert];
  if (buffered) d["buffered"] = true;
  return serializeJson(d, out, cap);
}

// ---------------------------------------------------------------- SD buffer
void bufferToSD(const Reading& r) {
  if (!sdOk) { Serial.println("[SD] not available, data lost"); return; }
  File f = SD.open(BUF_FILE, FILE_APPEND);
  if (!f) { Serial.println("[SD] open failed"); return; }
  if (f.size() > MAX_BUF_BYTES) { f.close(); Serial.println("[SD] buffer full"); return; }
  char line[320];
  size_t n = buildJson(r, true, line, sizeof(line));
  f.write((const uint8_t*)line, n);
  f.write('\n');
  uint32_t sz = f.size();
  f.close();
  hasBacklog = true;
  Serial.printf("[SD] buffered, file=%u bytes\n", (unsigned)sz);
}

// Đồng bộ lại theo lô nhỏ để không chặn mqtt.loop() (giữ keepalive)
void flushSD() {
  if (!sdOk || !hasBacklog) return;
  File f = SD.open(BUF_FILE, FILE_READ);
  if (!f) { hasBacklog = false; flushPos = 0; return; }
  f.seek(flushPos);
  int sent = 0;
  while (f.available() && sent < FLUSH_BATCH && mqtt.connected()) {
    uint32_t pos = f.position();
    String line = f.readStringUntil('\n');
    line.trim();
    if (line.isEmpty()) continue;
    if (!mqtt.publish(tTelemetry.c_str(), line.c_str())) { f.seek(pos); break; }
    sent++;
    mqtt.loop();
  }
  flushPos = f.position();
  bool done = !f.available();
  f.close();
  if (done) {
    SD.remove(BUF_FILE);
    hasBacklog = false;
    flushPos = 0;
    Serial.println("[SD] backlog synced");
  }
}

// ---------------------------------------------------------------- MQTT publish
bool publishReading(const Reading& r) {
  char buf[320];
  size_t n = buildJson(r, false, buf, sizeof(buf));
  return mqtt.publish(tTelemetry.c_str(), (const uint8_t*)buf, n, false);
}

void publishAlert(const AlertEvt& e) {
  JsonDocument d;
  d["device_id"] = DEVICE_ID;
  d["ts"] = e.ts;
  d["type"] = ALERT_NAME[e.level];
  if (!isnan(e.temp)) d["temp"] = r2(e.temp);
  char b[200];
  size_t n = serializeJson(d, b, sizeof(b));
  mqtt.publish(tAlert.c_str(), (const uint8_t*)b, n, false);
}

void publishConfig() {
  JsonDocument d;
  d["setpoint"] = cfg.setpoint;
  d["temp_min"] = cfg.tempMin;
  d["temp_max"] = cfg.tempMax;
  d["temp_critical"] = cfg.tempCritical;
  char b[160];
  size_t n = serializeJson(d, b, sizeof(b));
  mqtt.publish(tCfg.c_str(), (const uint8_t*)b, n, true);   // retained
}

void publishAck(bool ok, const char* reason) {
  JsonDocument d;
  d["ok"] = ok;
  d["reason"] = reason;
  char b[100];
  size_t n = serializeJson(d, b, sizeof(b));
  mqtt.publish(tAck.c_str(), (const uint8_t*)b, n, false);
}

// Lệnh cấu hình từ backend / AI: {"setpoint":4,"temp_min":0,"temp_max":8,"temp_critical":12}
void onMessage(char* topic, byte* payload, unsigned int len) {
  JsonDocument d;
  if (deserializeJson(d, payload, len)) { publishAck(false, "bad_json"); return; }
  Config n = cfg;
  if (d["setpoint"].is<float>())      n.setpoint     = d["setpoint"];
  if (d["temp_min"].is<float>())      n.tempMin      = d["temp_min"];
  if (d["temp_max"].is<float>())      n.tempMax      = d["temp_max"];
  if (d["temp_critical"].is<float>()) n.tempCritical = d["temp_critical"];

  bool valid = n.tempMin < n.setpoint && n.setpoint < n.tempMax && n.tempMax < n.tempCritical
               && n.setpoint >= -40 && n.tempCritical <= 60;
  if (!valid) { publishAck(false, "invalid_range"); return; }

  cfg = n;
  saveConfig();
  publishConfig();
  publishAck(true, "applied");
  Serial.printf("[CFG] sp=%.1f min=%.1f max=%.1f crit=%.1f\n", cfg.setpoint, cfg.tempMin, cfg.tempMax, cfg.tempCritical);
}

// ---------------------------------------------------------------- network
bool ensureNetwork() {
#if NET_MODE == 1
  static bool modemInit = false;
  static uint32_t lastTry = 0;
  if (!modemInit) {
    SerialAT.begin(115200, SERIAL_8N1, PIN_SIM_RX, PIN_SIM_TX);
    Serial.println("[4G] init modem");
    modemInit = modem.init();
    if (!modemInit) { vTaskDelay(pdMS_TO_TICKS(3000)); return false; }
  }
  if (modem.isGprsConnected()) return true;
  if (lastTry && millis() - lastTry < 15000) return false;
  lastTry = millis();
  Serial.println("[4G] connecting...");
  if (!modem.isNetworkConnected() && !modem.waitForNetwork(20000L)) return false;
  return modem.gprsConnect(APN, "", "");
#else
  static bool started = false, ntp = false;
  static uint32_t lastTry = 0;
  if (!started) {
    WiFi.mode(WIFI_STA);
    WiFi.setAutoReconnect(true);
    WiFi.begin(WIFI_SSID, WIFI_PASS);
    started = true;
    lastTry = millis();
  }
  if (WiFi.status() == WL_CONNECTED) {
    if (!ntp) { configTime(0, 0, "pool.ntp.org", "time.google.com"); ntp = true; }
    return true;
  }
  if (millis() - lastTry > 15000) {
    lastTry = millis();
    WiFi.disconnect();
    WiFi.begin(WIFI_SSID, WIFI_PASS);
  }
  return false;
#endif
}

void ensureMqtt() {
  static uint32_t lastTry = 0;
  if (mqtt.connected()) return;
  if (lastTry && millis() - lastTry < 5000) return;
  lastTry = millis();

  String clientId = String(DEVICE_ID) + "-" + String((uint32_t)ESP.getEfuseMac(), HEX);
  Serial.println("[MQTT] connecting...");
  // LWT: broker tự publish "offline" (retained) khi thiết bị mất kết nối đột ngột
  if (mqtt.connect(clientId.c_str(), MQTT_USER, MQTT_PASS, tStatus.c_str(), 1, true, "offline")) {
    Serial.println("[MQTT] connected");
    mqtt.publish(tStatus.c_str(), "online", true);
    mqtt.subscribe(tCmd.c_str(), 1);
    publishConfig();
  } else {
    Serial.printf("[MQTT] failed rc=%d\n", mqtt.state());
  }
}

#if NET_MODE == 1
void doAlertCall() {
  Serial.println("[CALL] dialing alert number");
  modem.callNumber(ALERT_PHONE);
  vTaskDelay(pdMS_TO_TICKS(CALL_RING_MS));
  modem.callHangup();
}
#endif

void dumpSD() {
  if (!sdOk) { Serial.println("[SD] not available"); return; }
  File f = SD.open(BUF_FILE, FILE_READ);
  if (!f) { Serial.println("[SD] no buffer file"); return; }
  Serial.printf("[SD] --- %u bytes ---\n", (unsigned)f.size());
  while (f.available()) Serial.write(f.read());
  f.close();
  Serial.println("[SD] --- end ---");
}

void netTask(void*) {
  for (;;) {
    bool up = ensureNetwork();
    if (up) ensureMqtt();
    if (mqtt.connected()) mqtt.loop();

    AlertEvt ae;
    while (xQueueReceive(alertQ, &ae, 0) == pdTRUE) {
      if (mqtt.connected()) publishAlert(ae);
    }

    Reading r;
    if (xQueueReceive(readQ, &r, pdMS_TO_TICKS(100)) == pdTRUE) {
      if (!(mqtt.connected() && publishReading(r))) bufferToSD(r);   // offline -> SD
    } else if (mqtt.connected()) {
      flushSD();                                                     // rảnh -> đồng bộ lại
    }

#if NET_MODE == 1
    if (callRequest) { callRequest = false; doAlertCall(); }
#endif
    if (dumpRequest) { dumpRequest = false; dumpSD(); }
    vTaskDelay(1);
  }
}

// ---------------------------------------------------------------- logic
AlertLevel evalAlert(const Reading& r, uint32_t now) {
  static uint32_t doorSince = 0, critSince = 0, lastCall = 0;
  static AlertLevel prev = AL_OK;

  if (r.door) { if (!doorSince) doorSince = now; } else doorSince = 0;

  AlertLevel lv = AL_OK;
  if (isnan(r.temp))                 lv = AL_SENSOR;
  else if (r.temp >= cfg.tempCritical) lv = AL_CRITICAL;
  else if (r.temp > cfg.tempMax)       lv = AL_HIGH;
  else if (r.temp < cfg.tempMin)       lv = AL_LOW;
  else if (doorSince && now - doorSince > DOOR_OPEN_ALERT_MS) lv = AL_DOOR;

  if (lv == AL_CRITICAL) {
    if (!critSince) critSince = now;
    if (now - critSince >= CRITICAL_HOLD_MS && (!lastCall || now - lastCall >= CALL_COOLDOWN_MS)) {
      lastCall = now;
      callRequest = true;       // chỉ có tác dụng khi NET_MODE == 1
    }
  } else {
    critSince = 0;
  }

  if (lv != prev) {
    prev = lv;
    AlertEvt e = { r.ts, lv, r.temp };
    xQueueSend(alertQ, &e, 0);
  }
  return lv;
}

// Bật/tắt có độ trễ + thời gian tối thiểu giữa 2 lần đóng ngắt. Mất cảm biến -> tắt ngay.
uint8_t controlTEC(float t) {
  static bool on = false;
  static uint32_t lastSwitch = 0;
  bool want = on;

  if (isnan(t)) {
    want = false;
  } else {
    float e = t - cfg.setpoint;
    if (e > TEC_DEADBAND)       want = true;
    else if (e < -TEC_DEADBAND) want = false;
  }

  uint32_t now = millis();
  if (want != on && (isnan(t) || lastSwitch == 0 || now - lastSwitch >= TEC_MIN_SWITCH_MS)) {
    on = want;
    lastSwitch = now;
    digitalWrite(PIN_TEC, on ? RELAY_ON : RELAY_OFF);
  }
  return on ? 1 : 0;
}

// Cửa mở = khoảng cách > DOOR_OPEN_CM hoặc không có tiếng dội (timeout)
bool readDoorOpen() {
  static bool state = false;   // mặc định đang đóng
  float d[3];
  for (int i = 0; i < 3; i++) {
    digitalWrite(PIN_DOOR_TRIG, LOW);  delayMicroseconds(2);
    digitalWrite(PIN_DOOR_TRIG, HIGH); delayMicroseconds(10);
    digitalWrite(PIN_DOOR_TRIG, LOW);
    long us = pulseIn(PIN_DOOR_ECHO, HIGH, 25000);
    d[i] = us ? us * 0.0343f / 2.0f : 999.0f;
    delay(20);
  }
  // lấy trung vị của 3 lần đo để lọc nhiễu
  if (d[0] > d[1]) { float t = d[0]; d[0] = d[1]; d[1] = t; }
  if (d[1] > d[2]) { float t = d[1]; d[1] = d[2]; d[2] = t; }
  if (d[0] > d[1]) { float t = d[0]; d[0] = d[1]; d[1] = t; }
  float med = d[1];

  // vùng đệm ±2cm để không nhấp nháy quanh ngưỡng
  if (med > DOOR_OPEN_CM + 2) state = true;
  else if (med < DOOR_OPEN_CM - 2) state = false;
  return state;
<<<<<<< HEAD
=======
    
  Serial.printf("[DOOR] %.1f cm -> %s\n", med, state ? "OPEN" : "CLOSED");
  return state;
>>>>>>> 186107030cd536af9faf4bfb0409ecda9e0a468a
}

void sampleAndQueue(uint32_t now) {
  Reading r = {};
  float t = ds.getTempCByIndex(0);
  r.temp = (t == DEVICE_DISCONNECTED_C || t < -55 || t > 125) ? NAN : t;
  float h = dht.readHumidity();
  r.hum = isnan(h) ? NAN : h;
  r.door = readDoorOpen();
  r.gpsFix = gps.location.isValid() && gps.location.age() < 5000;
  if (r.gpsFix) {
    r.lat = gps.location.lat();
    r.lon = gps.location.lng();
    r.speed = gps.speed.kmph();
  }
  r.ts = nowEpoch();
  r.alert = evalAlert(r, now);
  r.tec = controlTEC(r.temp);

  if (xQueueSend(readQ, &r, 0) != pdTRUE) Serial.println("[WARN] read queue full");
  Serial.printf("[DATA] T=%.2f H=%.1f door=%d gps=%d tec=%u alert=%s\n",
                r.temp, r.hum, r.door, r.gpsFix, r.tec, ALERT_NAME[r.alert]);
}

// ---------------------------------------------------------------- arduino
static uint32_t lastSample = 0;
static bool convPending = false;

void setup() {
  Serial.begin(115200);
  pinMode(PIN_DOOR_TRIG, OUTPUT);
  pinMode(PIN_DOOR_ECHO, INPUT);
  pinMode(PIN_LED, OUTPUT);

  digitalWrite(PIN_TEC, RELAY_OFF);
  pinMode(PIN_TEC, OUTPUT);

  loadConfig();

  String base = String("coldchain/") + DEVICE_ID;
  tTelemetry = base + "/telemetry";
  tStatus    = base + "/status";
  tAlert     = base + "/alert";
  tCmd       = base + "/cmd/config";
  tCfg       = base + "/config";
  tAck       = base + "/cmd/ack";

  SerialGPS.begin(9600, SERIAL_8N1, PIN_GPS_RX, PIN_GPS_TX);
  ds.begin();
  ds.setWaitForConversion(false);   // không chặn loop khi chờ chuyển đổi
  dht.begin();

  SPI.begin(PIN_SD_SCK, PIN_SD_MISO, PIN_SD_MOSI, PIN_SD_CS);
  sdOk = SD.begin(PIN_SD_CS);
  Serial.printf("[SD] %s\n", sdOk ? "ok" : "NOT FOUND - offline buffering disabled");
  if (sdOk) hasBacklog = SD.exists(BUF_FILE);

  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(onMessage);
  mqtt.setBufferSize(512);
  mqtt.setKeepAlive(30);

  readQ  = xQueueCreate(30, sizeof(Reading));
  alertQ = xQueueCreate(8, sizeof(AlertEvt));

  lastSample = millis() - TELEMETRY_INTERVAL_MS;   // lấy mẫu ngay lần đầu
  xTaskCreatePinnedToCore(netTask, "net", 10240, nullptr, 1, nullptr, 0);
}

void loop() {
  while (SerialGPS.available()) gps.encode(SerialGPS.read());

  if (Serial.available() && Serial.read() == 'd') dumpRequest = true;

  uint32_t now = millis();
  static uint32_t lastTimeSync = 0;
  if (now - lastTimeSync > 30000) { lastTimeSync = now; syncTimeFromGPS(); }

  if (!convPending && now - lastSample >= TELEMETRY_INTERVAL_MS) {
    lastSample = now;
    ds.requestTemperatures();
    convPending = true;
  }
  if (convPending && now - lastSample >= 800) {   // DS18B20 12-bit cần ~750ms
    convPending = false;
    sampleAndQueue(now);
  }

  digitalWrite(PIN_LED, mqtt.connected());
  delay(1);
}