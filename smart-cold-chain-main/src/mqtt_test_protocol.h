#pragma once
#include <ArduinoJson.h>
#include <cstdint>
#include <cstring>

#ifndef MQTT_TEST_BAD_TLS_NAME
#define MQTT_TEST_BAD_TLS_NAME 0
#endif
static_assert(MQTT_TEST_BAD_TLS_NAME == 0 || MQTT_TEST_BAD_TLS_NAME == 1, "TLS test flag must be 0 or 1");

namespace MqttTest {
static constexpr const char *DEVICE_CODE = "CT-001";
// Verified on physical CT-001 hardware: GPIO32=HIGH turns relay/TEC ON, GPIO32=LOW turns it OFF.
static constexpr bool RELAY_ACTIVE_LOW = false;
inline void applyRelayState(JsonDocument &d, bool relayOn) {
  const bool gpioHigh = RELAY_ACTIVE_LOW ? !relayOn : relayOn;
  d["relay_state"] = relayOn ? "on" : "off";
  d["sensor_status"]["relay_gpio"] = gpioHigh ? "GPIO32=HIGH (commanded)" : "GPIO32=LOW (commanded)";
}
static constexpr const char *tlsServerName() {
  return MQTT_TEST_BAD_TLS_NAME ? "not-mosquitto.invalid" : "mosquitto";
}
static constexpr const char *tlsServerName(const char *brokerHost, const char *overrideName = nullptr) {
  return MQTT_TEST_BAD_TLS_NAME
      ? "not-mosquitto.invalid"
      : (overrideName && overrideName[0] ? overrideName : brokerHost);
}
inline bool isPlaceholder(const char *value) {
  return !value || !value[0] || std::strstr(value, "REPLACE_WITH_") != nullptr;
}

inline void buildStatus(JsonDocument &d, const char *boot, const char *connection,
                        uint64_t sessionSequence, const char *state) {
  d["schema_version"] = 1;
  d["device_code"] = DEVICE_CODE;
  d["boot_id"] = boot;
  d["connection_id"] = connection;
  d["connection_boot_id"] = boot;
  d["session_seq"] = sessionSequence;
  d["state"] = state;
}

inline void buildTelemetry(JsonDocument &d, const char *boot, const char *message,
                           uint64_t monotonicMs, const char *utc) {
  d["schema_version"] = 1;
  d["device_code"] = DEVICE_CODE;
  d["message_id"] = message;
  d["boot_id"] = boot;
  d["sequence_no"] = 1;
  d["monotonic_ms"] = monotonicMs;
  d["measured_at_device"] = utc;
  d["time_source"] = "ntp";
  d["time_quality"] = "good";
  d["is_backfill"] = false;
  d["config_version_no"] = nullptr;
  d["temperature_c"] = nullptr;
  d["humidity_pct"] = nullptr;
  d["door_open"] = nullptr;
  d["control_mode"] = nullptr;
  d["manual_expires_at"] = nullptr;
  d["gps"]["fix"] = false;
  d["gps"]["lat"] = nullptr;
  d["gps"]["lng"] = nullptr;
  d["sensor_status"]["temperature_c"] = "not_sampled";
  d["sensor_status"]["humidity_pct"] = "not_sampled";
  d["sensor_status"]["door_open"] = "not_sampled";
  d["sensor_status"]["gps"] = "not_sampled";
  d["sensor_status"]["relay_feedback"] = "not_measured";
  applyRelayState(d, false);
}

inline bool matchesSyncAck(const JsonDocument &d, const char *message) {
  const char *code = d["device_code"] | "";
  const char *kind = d["kind"] | "";
  const char *id = d["message_id"] | "";
  return message && message[0] && d["schema_version"].is<int>() && d["schema_version"].as<int>() == 1
      && std::strcmp(code, DEVICE_CODE) == 0 && std::strcmp(kind, "telemetry") == 0
      && std::strcmp(id, message) == 0;
}
}  // namespace MqttTest
