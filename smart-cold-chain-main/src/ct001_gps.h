#pragma once
#include <ArduinoJson.h>

namespace Ct001Gps {
void beginGps();
void applyGps(JsonDocument &telemetry);
}  // namespace Ct001Gps
