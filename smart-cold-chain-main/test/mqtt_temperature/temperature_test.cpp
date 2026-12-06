#include <cassert>
#include <cstdio>
#include <string>
#include "mqtt_test_protocol.h"
#include "mqtt_test_temperature.h"

static void emit(const MqttTest::TemperatureSample &sample) {
  JsonDocument d;
  MqttTest::buildTelemetry(d, "c39b9dba-8d21-4cef-8f67-d77eaef9f286",
    "3ce44dd0-8fdb-42bf-a098-deff558fca12", 12345, "2026-12-05T00:00:00Z");
  MqttTest::applyTemperature(d, sample);
  JsonDocument row;
  row["payload"] = d;
  row["valid"] = sample.valid;
  std::string line;
  serializeJson(row, line);
  std::puts(line.c_str());
}

int main() {
  using namespace MqttTest;
  assert(classifyTemperature(4.125f).valid);
  assert(classifyTemperature(-55.0f).valid);
  assert(classifyTemperature(125.0f).valid);
  for (const float value : {-127.0f, 85.0f, -55.0625f, 125.0625f, INFINITY, NAN}) {
    assert(!classifyTemperature(value).valid);
  }
  emit(classifyTemperature(4.125f));
  emit(classifyTemperature(-127.0f));
  emit(classifyTemperature(85.0f));
  emit(classifyTemperature(NAN));
  emit(classifyTemperature(126.0f));
  emit(temperatureError("conversion_timeout"));
}
