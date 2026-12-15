#pragma once
#include <ArduinoJson.h>
#include <cmath>

namespace MqttTest {
struct TemperatureSample {
  float celsius;
  const char *status;
  bool valid;
};

inline TemperatureSample temperatureError(const char *status) { return {NAN, status, false}; }

inline TemperatureSample classifyTemperature(float value) {
  if (!std::isfinite(value)) return temperatureError("non_finite");
  if (value == -127.0f) return temperatureError("disconnected_or_crc_error");
  // First bench reading at exactly85C is ambiguous with the DS18B20 power-on default.
  if (value == 85.0f) return temperatureError("power_on_85");
  if (value < -55.0f || value > 125.0f) return temperatureError("out_of_range");
  return {value, "ok", true};
}

inline void applyTemperature(JsonDocument &d, const TemperatureSample &sample) {
  if (sample.valid) d["temperature_c"] = sample.celsius;
  else d["temperature_c"] = nullptr;
  d["sensor_status"]["temperature_c"] = sample.status;
  d["sensor_status"]["temp"] = sample.status;
}

void beginTemperature();
void restartTemperature();
bool pollTemperature(TemperatureSample &sample);
unsigned temperatureGpio();
}  // namespace MqttTest
