#pragma once
#include <ArduinoJson.h>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <ctime>
#include "mqtt_test_protocol.h"
#include "mqtt_test_temperature.h"

#ifndef CT001_DEFAULT_MIN
#define CT001_DEFAULT_MIN -22.0f
#endif
#ifndef CT001_DEFAULT_MAX
#define CT001_DEFAULT_MAX -18.0f
#endif

namespace Ct001Relay {
static constexpr uint8_t RELAY_PIN = 32;
static constexpr uint8_t RELAY_ON_LEVEL = MqttTest::RELAY_ACTIVE_LOW ? LOW : HIGH;
static constexpr uint8_t RELAY_OFF_LEVEL = MqttTest::RELAY_ACTIVE_LOW ? HIGH : LOW;
static constexpr uint64_t AUTO_MIN_SWITCH_MS = 45000ULL;
static constexpr uint64_t COMMAND_EXPIRY_SEC = 30ULL;

struct AckRecord {
  char ackId[37] = {};
  char commandId[37] = {};
  char result[16] = {};
  char reason[40] = {};
  bool hasRetryAfter = false;
  uint32_t retryAfterSeconds = 0;
};

inline bool parseTwoDigits(const char *p, int &out) {
  if (p[0] < '0' || p[0] > '9' || p[1] < '0' || p[1] > '9') return false;
  out = (p[0] - '0') * 10 + (p[1] - '0');
  return true;
}

// Pure-math ISO-8601 UTC parser (YYYY-MM-DDTHH:MM:SS[.sss]Z or +00:00).
// Avoids timegm() which is not available in ESP32 newlib.
inline bool parseIsoUtcSec(const char *iso, int64_t &outSec) {
  if (!iso || std::strlen(iso) < 20) return false;
  int y1 = 0, y2 = 0, m = 0, d = 0, hh = 0, mm = 0, ss = 0;
  if (!parseTwoDigits(iso, y1) || !parseTwoDigits(iso + 2, y2) || iso[4] != '-' ||
      !parseTwoDigits(iso + 5, m) || iso[7] != '-' || !parseTwoDigits(iso + 8, d) ||
      (iso[10] != 'T' && iso[10] != 't') || !parseTwoDigits(iso + 11, hh) ||
      iso[13] != ':' || !parseTwoDigits(iso + 14, mm) || iso[16] != ':' ||
      !parseTwoDigits(iso + 17, ss)) {
    return false;
  }
  const int year = y1 * 100 + y2;
  if (m < 1 || m > 12 || d < 1 || d > 31 || hh > 23 || mm > 59 || ss > 59) return false;
  // Howard Hinnant's civil-from-days inverse (days since 1970-01-01).
  int64_t y = year - (m <= 2 ? 1 : 0);
  const int64_t era = (y >= 0 ? y : y - 399) / 400;
  const int64_t yoe = y - era * 400;
  const int64_t doy = (153 * (m + (m > 2 ? -3 : 9)) + 2) / 5 + d - 1;
  const int64_t doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
  const int64_t days = era * 146097 + doe - 719468;
  outSec = days * 86400LL + static_cast<int64_t>(hh) * 3600LL +
           static_cast<int64_t>(mm) * 60LL + static_cast<int64_t>(ss);
  return true;
}

inline void formatIsoUtc(int64_t epochSec, char out[32]) {
  const time_t t = static_cast<time_t>(epochSec);
  tm utc = {};
  gmtime_r(&t, &utc);
  std::strftime(out, 32, "%Y-%m-%dT%H:%M:%SZ", &utc);
}

class RelayController {
 public:
  bool relayOn = false;
  bool manualMode = false;
  bool hasSwitched = false;
  uint64_t lastSwitchMs = 0;
  bool hasManualDeadline = false;
  uint64_t manualDeadlineMs = 0;
  int64_t manualExpiresUtcSec = 0;
  bool hasConfigVersion = false;
  int32_t configVersionNo = 0;
  float targetMin = CT001_DEFAULT_MIN;
  float targetMax = CT001_DEFAULT_MAX;

  static constexpr size_t ACK_CACHE_SIZE = 16;
  AckRecord ackCache[ACK_CACHE_SIZE] = {};
  size_t ackCacheCount = 0;
  size_t ackCacheNext = 0;

  void loadConfig(float minVal, float maxVal, bool hasVer, int32_t verNo) {
    targetMin = minVal;
    targetMax = maxVal;
    hasConfigVersion = hasVer;
    configVersionNo = verNo;
  }

  const AckRecord *findCachedAck(const char *commandId) const {
    for (size_t i = 0; i < ackCacheCount; ++i) {
      if (std::strcmp(ackCache[i].commandId, commandId) == 0) return &ackCache[i];
    }
    return nullptr;
  }

  void storeAck(const AckRecord &ack) {
    ackCache[ackCacheNext] = ack;
    ackCacheNext = (ackCacheNext + 1) % ACK_CACHE_SIZE;
    if (ackCacheCount < ACK_CACHE_SIZE) ++ackCacheCount;
  }

  bool setRelayState(bool on, uint64_t nowMs) {
    if (relayOn == on) return false;
    relayOn = on;
    hasSwitched = true;
    lastSwitchMs = nowMs;
    return true;
  }

  void enterAuto() {
    manualMode = false;
    hasManualDeadline = false;
    manualDeadlineMs = 0;
    manualExpiresUtcSec = 0;
  }

  bool evaluateAuto(uint64_t nowMs, const MqttTest::TemperatureSample &temp) {
    if (manualMode && hasManualDeadline && nowMs >= manualDeadlineMs) {
      enterAuto();
    }
    // Manual override has strictly higher priority than temperature conditions.
    if (manualMode) return false;

    if (!temp.valid) {
      if (relayOn) return setRelayState(false, nowMs);
      return false;
    }

    bool desired = relayOn;
    if (temp.celsius > targetMax) desired = true;
    else if (temp.celsius < targetMin) desired = false;

    if (desired != relayOn && (!hasSwitched || nowMs - lastSwitchMs >= AUTO_MIN_SWITCH_MS)) {
      return setRelayState(desired, nowMs);
    }
    return false;
  }

  bool handleCommand(const JsonDocument &cmd, bool timeReady, int64_t nowUtcSec, uint64_t nowMs,
                     const MqttTest::TemperatureSample &lastTemp, const char *newAckId,
                     AckRecord &outAck, bool &stateChanged, bool &configChanged) {
    stateChanged = false;
    configChanged = false;
    if ((cmd["schema_version"] | 0) != 1) return false;
    const char *commandId = cmd["command_id"] | "";
    const char *type = cmd["type"] | "";
    const char *issuedAt = cmd["issued_at"] | "";
    const char *expiresAt = cmd["expires_at"] | "";
    if (std::strlen(commandId) != 36 || !type[0]) return false;

    if (const AckRecord *prev = findCachedAck(commandId)) {
      outAck = *prev;
      return true;
    }

    if (manualMode && hasManualDeadline && nowMs >= manualDeadlineMs) {
      enterAuto();
    }

    outAck = AckRecord{};
    std::memcpy(outAck.ackId, newAckId, 37);
    std::memcpy(outAck.commandId, commandId, 37);
    std::snprintf(outAck.result, sizeof(outAck.result), "applied");

    auto reject = [&](const char *reason, uint32_t retrySec = 0, bool withRetry = false) {
      std::snprintf(outAck.result, sizeof(outAck.result), "rejected");
      std::snprintf(outAck.reason, sizeof(outAck.reason), "%s", reason);
      outAck.hasRetryAfter = withRetry;
      outAck.retryAfterSeconds = retrySec;
    };

    int64_t issuedSec = 0, expiresSec = 0;
    if (!timeReady || nowUtcSec <= 1700000000) {
      reject("time_unknown");
    } else if (!parseIsoUtcSec(issuedAt, issuedSec) || !parseIsoUtcSec(expiresAt, expiresSec) ||
               nowUtcSec >= expiresSec || nowUtcSec >= issuedSec + static_cast<int64_t>(COMMAND_EXPIRY_SEC)) {
      reject("expired");
    } else if (std::strcmp(type, "set_target_range") == 0) {
      const int32_t ver = cmd["config_version_no"] | 0;
      const float tMin = cmd["target_min"] | 0.0f;
      const float tMax = cmd["target_max"] | 0.0f;
      if (ver < 1 || tMax - tMin < 2.0f || tMin < -40.0f || tMax > 60.0f) {
        reject("invalid_range");
      } else if (hasConfigVersion && ver <= configVersionNo) {
        reject("stale_config_version");
      } else {
        targetMin = tMin;
        targetMax = tMax;
        hasConfigVersion = true;
        configVersionNo = ver;
        configChanged = true;
        stateChanged = evaluateAuto(nowMs, lastTemp);
      }
    } else if (std::strcmp(type, "set_relay_auto") == 0) {
      enterAuto();
      stateChanged = evaluateAuto(nowMs, lastTemp);
    } else if (std::strcmp(type, "set_relay_manual") == 0) {
      const char *stateStr = cmd["state"] | "";
      if (std::strcmp(stateStr, "on") != 0 && std::strcmp(stateStr, "off") != 0) {
        reject("invalid_state");
      } else {
        const bool desired = std::strcmp(stateStr, "on") == 0;
        const bool hasDuration = !cmd["duration_seconds"].isNull() && cmd["duration_seconds"].is<int>();
        const int duration = hasDuration ? cmd["duration_seconds"].as<int>() : 0;
        if (hasDuration && (duration < 1 || duration > 1800)) {
          reject("invalid_duration");
        } else if (hasDuration) {
          const uint64_t elapsed = hasSwitched ? (nowMs - lastSwitchMs) : AUTO_MIN_SWITCH_MS;
          if (desired != relayOn && elapsed < AUTO_MIN_SWITCH_MS) {
            const uint32_t retry = static_cast<uint32_t>((AUTO_MIN_SWITCH_MS - elapsed + 999ULL) / 1000ULL);
            reject("min_switch_interval", retry, true);
          } else {
            stateChanged = setRelayState(desired, nowMs);
            manualMode = true;
            hasManualDeadline = true;
            manualDeadlineMs = nowMs + static_cast<uint64_t>(duration) * 1000ULL;
            manualExpiresUtcSec = nowUtcSec + static_cast<int64_t>(duration);
          }
        } else {
          // Indefinite Admin manual override from web: apply immediately and hold until set_relay_auto.
          stateChanged = setRelayState(desired, nowMs);
          manualMode = true;
          hasManualDeadline = false;
          manualDeadlineMs = 0;
          manualExpiresUtcSec = 0;
        }
      }
    } else {
      reject("unsupported_command");
    }

    storeAck(outAck);
    return true;
  }
};
}  // namespace Ct001Relay
