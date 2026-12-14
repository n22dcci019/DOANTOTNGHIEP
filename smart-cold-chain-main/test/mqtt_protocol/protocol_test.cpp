#include <cassert>
#include <cstdio>
#include <cstring>
#include "mqtt_test_protocol.h"

using namespace MqttTest;
static constexpr const char *BOOT = "c39b9dba-8d21-4cef-8f67-d77eaef9f286";
static constexpr const char *CONNECTION = "a137c098-3847-4f84-b4db-d1e807fd1642";
static constexpr const char *MESSAGE = "6f1c2a9e-4f0b-4a7e-9d2a-1d3b5c7e8f90";

static void emit(const char *kind, JsonDocument &payload) {
  JsonDocument row;
  row["type"] = kind;
  row["payload"] = payload;
  std::string line;
  serializeJson(row, line);
  std::puts(line.c_str());
}

int main() {
  JsonDocument d;
  buildStatus(d, BOOT, CONNECTION, 1, "online");
  assert(d["connection_boot_id"] == BOOT);
  emit("status", d);
  d.clear();
  buildStatus(d, BOOT, CONNECTION, 1, "offline");
  emit("status", d);
  d.clear();
  buildTelemetry(d, BOOT, MESSAGE, 12345, "2026-12-05T00:00:00Z");
  for (auto field : {"temperature_c", "humidity_pct", "door_open", "control_mode", "config_version_no"}) {
    assert(d[field].isNull());
  }
  assert(d["relay_state"] == "off");
  assert(d["sensor_status"]["relay_gpio"] == "GPIO32=LOW (commanded)");
  assert(d["gps"]["fix"] == false);
  assert(d["sensor_status"]["relay_feedback"] == "not_measured");
  assert(d["is_backfill"] == false);
  assert(d["sensor_status"]["temperature_c"] == "not_sampled");
  emit("telemetry", d);
  applyRelayState(d, true);
  assert(d["relay_state"] == "on");
  assert(d["sensor_status"]["relay_gpio"] == "GPIO32=HIGH (commanded)");
  applyRelayState(d, false);
  assert(d["relay_state"] == "off");
  assert(d["sensor_status"]["relay_gpio"] == "GPIO32=LOW (commanded)");

  JsonDocument ack;
  ack["schema_version"] = 1;
  ack["device_code"] = "CT-001";
  ack["kind"] = "telemetry";
  ack["message_id"] = MESSAGE;
  assert(matchesSyncAck(ack, MESSAGE));
  assert(!matchesSyncAck(ack, BOOT));
  ack["kind"] = "event";
  assert(!matchesSyncAck(ack, MESSAGE));
  ack["kind"] = "telemetry";
  ack["device_code"] = "SIM-01";
  assert(!matchesSyncAck(ack, MESSAGE));
  ack["device_code"] = "CT-001";
  ack["schema_version"] = 2;
  assert(!matchesSyncAck(ack, MESSAGE));
  ack["schema_version"] = true;
  assert(!matchesSyncAck(ack, MESSAGE));
  ack["schema_version"] = 1;
  ack["message_id"] = nullptr;
  assert(!matchesSyncAck(ack, MESSAGE));
#if MQTT_TEST_BAD_TLS_NAME
  assert(std::strcmp(tlsServerName(), "mosquitto") != 0);
  assert(std::strcmp(tlsServerName("demo.s1.eu.hivemq.cloud", ""), "not-mosquitto.invalid") == 0);
#else
  assert(std::strcmp(tlsServerName(), "mosquitto") == 0);
  assert(std::strcmp(tlsServerName("demo.s1.eu.hivemq.cloud", ""), "demo.s1.eu.hivemq.cloud") == 0);
  assert(std::strcmp(tlsServerName("192.168.1.40", "mosquitto"), "mosquitto") == 0);
#endif
  assert(isPlaceholder(""));
  assert(isPlaceholder("REPLACE_WITH_YOUR_CLUSTER.s1.eu.hivemq.cloud"));
  assert(!isPlaceholder("demo.s1.eu.hivemq.cloud"));
}
