#include <Arduino.h>
#include <algorithm>
#include "config.h"
#include "ct001_door.h"

namespace {
constexpr unsigned long ECHO_TIMEOUT_US = 25000UL;  // ~430 cm max range
constexpr int SAMPLE_COUNT = 3;

float pingOnceCm(bool &timedOut) {
  digitalWrite(PIN_DOOR_TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(PIN_DOOR_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(PIN_DOOR_TRIG, LOW);

  const unsigned long durationUs = pulseIn(PIN_DOOR_ECHO, HIGH, ECHO_TIMEOUT_US);
  if (durationUs == 0) {
    timedOut = true;
    return NAN;
  }
  timedOut = false;
  return (static_cast<float>(durationUs) * 0.0343f) / 2.0f;
}
}  // namespace

namespace Ct001Door {
void beginDoor() {
  pinMode(PIN_DOOR_TRIG, OUTPUT);
  digitalWrite(PIN_DOOR_TRIG, LOW);
  pinMode(PIN_DOOR_ECHO, INPUT);
}

DoorSample readDoor() {
  float validSamples[SAMPLE_COUNT] = {};
  int validCount = 0;
  int timeoutCount = 0;

  for (int i = 0; i < SAMPLE_COUNT; ++i) {
    if (i > 0) delay(15);
    bool timedOut = false;
    const float cm = pingOnceCm(timedOut);
    if (timedOut) {
      ++timeoutCount;
      continue;
    }
    if (std::isfinite(cm) && cm >= 2.0f && cm <= 400.0f) {
      validSamples[validCount++] = cm;
    }
  }

  if (validCount == 0) {
    return doorError(timeoutCount == SAMPLE_COUNT ? "no_echo_or_disconnected" : "out_of_range");
  }

  std::sort(validSamples, validSamples + validCount);
  const float medianCm = validSamples[validCount / 2];
  return classifyDoorDistance(medianCm, static_cast<float>(DOOR_OPEN_CM));
}
}  // namespace Ct001Door
