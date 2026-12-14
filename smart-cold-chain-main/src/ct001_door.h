#pragma once
#include <ArduinoJson.h>
#include <cmath>

namespace Ct001Door {
constexpr float DEFAULT_OPEN_THRESHOLD_CM = 10.0f;

struct DoorSample {
  float distanceCm;
  bool doorOpen;
  const char *status;
  bool valid;
};

inline DoorSample doorError(const char *status) {
  return {NAN, false, status, false};
}

inline DoorSample classifyDoorDistance(float distanceCm, float thresholdCm = DEFAULT_OPEN_THRESHOLD_CM) {
  if (!std::isfinite(distanceCm)) return doorError("non_finite");
  if (distanceCm < 2.0f || distanceCm > 400.0f) return doorError("out_of_range");
  return {distanceCm, distanceCm > thresholdCm, "ok", true};
}

inline void applyDoor(JsonDocument &d, const DoorSample &sample, int thresholdCm = static_cast<int>(DEFAULT_OPEN_THRESHOLD_CM)) {
  if (sample.valid) {
    d["door_open"] = sample.doorOpen;
    d["sensor_status"]["door_distance_cm"] = std::round(sample.distanceCm * 10.0f) / 10.0f;
  } else {
    d["door_open"] = nullptr;
    d["sensor_status"]["door_distance_cm"] = nullptr;
  }
  d["sensor_status"]["door"] = sample.status;
  d["sensor_status"]["door_open"] = sample.status;
  d["sensor_status"]["door_threshold_cm"] = thresholdCm;
}

void beginDoor();
DoorSample readDoor();
}  // namespace Ct001Door
