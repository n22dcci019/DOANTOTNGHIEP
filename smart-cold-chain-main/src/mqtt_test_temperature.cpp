#include <Arduino.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include "config.h"
#include "mqtt_test_temperature.h"

static_assert(PIN_DS18B20 != 32, "Temperature pin must not use the relay GPIO");

namespace {
OneWire wire(PIN_DS18B20);
DallasTemperature sensor(&wire);
DeviceAddress address = {};
bool conversionStarted = false;
bool finished = false;
uint32_t startedAt = 0;
MqttTest::TemperatureSample cached = MqttTest::temperatureError("not_sampled");
}

namespace MqttTest {
unsigned temperatureGpio() { return PIN_DS18B20; }

void beginTemperature() {
  sensor.begin();
  sensor.setWaitForConversion(false);
}

void restartTemperature() {
  conversionStarted = false;
  finished = false;
  cached = temperatureError("not_sampled");
}

bool pollTemperature(TemperatureSample &sample) {
  if (!finished && !conversionStarted) {
    if (!sensor.getAddress(address, 0)) cached = temperatureError("not_found");
    else if (address[0] != 0x28) cached = temperatureError("not_ds18b20");
    else if (sensor.isParasitePowerMode()) cached = temperatureError("parasite_power_not_supported");
    else {
      const auto request = sensor.requestTemperaturesByAddress(address);
      if (!request.result) cached = temperatureError("request_failed");
      else { startedAt = request.timestamp; conversionStarted = true; return false; }
    }
    finished = true;
  }
  if (!finished) {
    const uint32_t elapsed = millis() - startedAt;
    // Wait the maximum12-bit conversion time while the caller continues mqtt.loop().
    if (elapsed < 750) return false;
    if (!sensor.isConversionComplete()) {
      if (elapsed < 1000) return false;
      cached = temperatureError("conversion_timeout");
    } else {
      // DallasTemperature validates the scratchpad CRC and returns -127 on read failure.
      cached = classifyTemperature(sensor.getTempC(address));
    }
    finished = true;
  }
  sample = cached;
  return true;
}
}  // namespace MqttTest
