#include <Arduino.h>
#include <WiFi.h>
#include <esp_system.h>
#include <esp_sntp.h>
#include <time.h>
#include "wifi_secrets.h"

// Matches current config.h: active-low relay, RELAY_OFF = HIGH.
// This electrical OFF level has NOT been verified on hardware.
static constexpr uint8_t RELAY_PIN = 32;
static constexpr uint8_t RELAY_OFF_LEVEL = HIGH;
static uint32_t lastRetry = 0;
static uint32_t lastReport = 0;
static uint32_t ntpStarted = 0;
static bool wasConnected = false;
static bool ntpSynced = false;
static bool ntpTimeoutReported = false;

static void wifiEvent(WiFiEvent_t event, WiFiEventInfo_t info) {
  if (event == ARDUINO_EVENT_WIFI_STA_DISCONNECTED) {
    Serial.printf("[WiFi] disconnected reason_code=%u\n",
                  static_cast<unsigned>(info.wifi_sta_disconnected.reason));
  }
}

void setup() {
  // Set the output latch before enabling output, before Serial or Wi-Fi.
  digitalWrite(RELAY_PIN, RELAY_OFF_LEVEL);
  pinMode(RELAY_PIN, OUTPUT);
  Serial.begin(115200);
  Serial.printf("[BOOT] Wi-Fi only; GPIO32=HIGH (OFF per code, unverified); IDF=%s\n",
                esp_get_idf_version());
  WiFi.onEvent(wifiEvent);
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  Serial.println("[WiFi] connecting");
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  lastRetry = millis();
}

void loop() {
  const uint32_t now = millis();
  const bool connected = WiFi.status() == WL_CONNECTED;
  if (connected && !wasConnected) {
    Serial.println("[WiFi] connected");
    configTime(0, 0, "pool.ntp.org", "time.google.com");
    ntpStarted = now;
    ntpTimeoutReported = false;
    Serial.println("[NTP] requested UTC sync");
  }
  if (connected && (!wasConnected || now - lastReport >= 10000)) {
    lastReport = now;
    Serial.printf("[WiFi] status=%d IP=%s gateway=%s RSSI=%d dBm\n",
                  static_cast<int>(WiFi.status()), WiFi.localIP().toString().c_str(),
                  WiFi.gatewayIP().toString().c_str(), WiFi.RSSI());
  }
  if (!connected && now - lastRetry >= 15000) {
    lastRetry = now;
    Serial.printf("[WiFi] status=%d; reconnecting\n", static_cast<int>(WiFi.status()));
    WiFi.reconnect();
  }
  if (connected && !ntpSynced) {
    const time_t epoch = time(nullptr);
    if (sntp_get_sync_status() == SNTP_SYNC_STATUS_COMPLETED && epoch > 1700000000) {
      ntpSynced = true;
      struct tm utc;
      gmtime_r(&epoch, &utc);
      char formatted[32];
      strftime(formatted, sizeof(formatted), "%Y-%m-%dT%H:%M:%SZ", &utc);
      Serial.printf("[NTP] synchronized UTC=%s\n", formatted);
    } else if (!ntpTimeoutReported && now - ntpStarted >= 30000) {
      ntpTimeoutReported = true;
      Serial.println("[NTP] not synchronized after 30s; still waiting (check DNS/Internet/UDP123)");
    }
  }
  wasConnected = connected;
  delay(100);
}
