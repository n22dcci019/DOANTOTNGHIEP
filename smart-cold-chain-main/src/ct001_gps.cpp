#include <Arduino.h>
#include <TinyGPSPlus.h>
#include <esp_timer.h>
#include "config.h"
#include "ct001_gps.h"

namespace Ct001Gps {
namespace {
constexpr int64_t MAX_AGE_US = 5 * 1000 * 1000;
struct Reading {
  int64_t receivedUs;
  bool fix;
  double lat;
  double lng;
};

TinyGPSPlus parser;
Reading latest = {};
portMUX_TYPE gpsLock = portMUX_INITIALIZER_UNLOCKED;

// Drain UART2 on its event task even while the modem is reconnecting.
void receiveGps() {
  while (Serial2.available()) {
    const int byteRead = Serial2.read();
    if (byteRead < 0) break;
    if (!parser.encode(static_cast<char>(byteRead)) || !parser.time.isUpdated()) continue;

    // Both RMC and GGA commit time on a valid checksum, even after losing fix.
    // Consume the update flags so a previous location cannot survive a no-fix sentence.
    parser.time.value();
    Reading reading = {esp_timer_get_time(), false, 0, 0};
    if (parser.location.isUpdated()) {
      reading.lat = parser.location.lat();
      reading.lng = parser.location.lng();
      reading.fix = reading.lat >= -90 && reading.lat <= 90 &&
                    reading.lng >= -180 && reading.lng <= 180;
    }
    portENTER_CRITICAL(&gpsLock);
    latest = reading;
    portEXIT_CRITICAL(&gpsLock);
  }
}
}  // namespace

void beginGps() {
  Serial2.begin(9600, SERIAL_8N1, PIN_GPS_RX, PIN_GPS_TX);
  Serial2.onReceive(receiveGps);
}

void applyGps(JsonDocument &telemetry) {
  portENTER_CRITICAL(&gpsLock);
  const Reading reading = latest;
  portEXIT_CRITICAL(&gpsLock);

  const bool fresh = reading.receivedUs > 0 && esp_timer_get_time() - reading.receivedUs <= MAX_AGE_US;
  const bool fix = fresh && reading.fix;
  telemetry["gps"]["fix"] = fix;
  telemetry["sensor_status"]["gps"] = fix ? "ok" : (fresh ? "no_fix" : "no_data");
  if (fix) {
    telemetry["gps"]["lat"] = reading.lat;
    telemetry["gps"]["lng"] = reading.lng;
  } else {
    telemetry["gps"]["lat"] = nullptr;
    telemetry["gps"]["lng"] = nullptr;
  }
}
}  // namespace Ct001Gps
