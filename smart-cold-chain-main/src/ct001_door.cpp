#include <Arduino.h>
#include <algorithm>
#include "config.h"
#include "ct001_door.h"

namespace {
constexpr uint32_t IDLE_LOW_US = 2000;
constexpr uint32_t MIN_RISE_US = 50;
constexpr uint32_t MAX_RISE_US = 1500;
constexpr uint32_t ECHO_TIMEOUT_US = 25000;
constexpr int SAMPLE_COUNT = 5;
constexpr int REQUIRED_SAMPLES = 3;
constexpr int PING_GAP_MS = 65;

float pingOnceCm() {
  // GPIO34 can float when disconnected. Reject activity before our trigger.
  const uint32_t idleStart = micros();
  while (micros() - idleStart < IDLE_LOW_US) {
    if (digitalRead(PIN_DOOR_ECHO) != LOW) return NAN;
  }

  digitalWrite(PIN_DOOR_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(PIN_DOOR_TRIG, LOW);

  // Only measure the first reply to this trigger, never a later noise pulse.
  const uint32_t triggerEnd = micros();
  while (digitalRead(PIN_DOOR_ECHO) == LOW) {
    if (micros() - triggerEnd >= MAX_RISE_US) return NAN;
  }
  const uint32_t rise = micros();
  const uint32_t responseDelay = rise - triggerEnd;
  if (responseDelay < MIN_RISE_US || responseDelay > MAX_RISE_US) return NAN;

  while (digitalRead(PIN_DOOR_ECHO) == HIGH) {
    if (micros() - rise >= ECHO_TIMEOUT_US) return NAN;
  }
  const uint32_t durationUs = micros() - rise;
  return static_cast<float>(durationUs) * 0.0343f / 2.0f;
}
}  // namespace

namespace Ct001Door {
void beginDoor() {
  pinMode(PIN_DOOR_TRIG, OUTPUT);
  digitalWrite(PIN_DOOR_TRIG, LOW);
  pinMode(PIN_DOOR_ECHO, INPUT);
}

DoorSample readDoor() {
  float distances[SAMPLE_COUNT] = {};
  int count = 0;
  int outOfRange = 0;

  for (int i = 0; i < SAMPLE_COUNT; ++i) {
    if (i > 0) delay(PING_GAP_MS);
    const float cm = pingOnceCm();
    if (!std::isfinite(cm)) continue;
    if (classifyDoorDistance(cm, DOOR_OPEN_CM).valid) {
      distances[count++] = cm;
    } else {
      ++outOfRange;
    }
  }

  if (outOfRange >= REQUIRED_SAMPLES) return doorError("out_of_range");
  if (count < REQUIRED_SAMPLES) return doorError("no_echo_or_disconnected");

  // Any majority of five includes the median. Require a tight group that
  // agrees on the door state, even when the readings straddle the threshold.
  std::sort(distances, distances + count);
  const float median = distances[count / 2];
  const float maxSpan = std::max(1.0f, median * 0.05f);
  for (int last = REQUIRED_SAMPLES - 1; last < count; ++last) {
    const float low = distances[last - REQUIRED_SAMPLES + 1];
    const float high = distances[last];
    if (high - low <= maxSpan && (low > DOOR_OPEN_CM || high <= DOOR_OPEN_CM)) {
      return classifyDoorDistance(median, DOOR_OPEN_CM);
    }
  }
  return doorError("no_echo_or_disconnected");
}
}  // namespace Ct001Door
