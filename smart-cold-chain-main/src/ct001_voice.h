#pragma once

#include <Arduino.h>
#include <ArduinoJson.h>
#include <Preferences.h>
#include <TinyGsmClient.h>
#include "config.h"
#include "ct001_relay.h"
#include "dispatch_phone.h"

namespace Ct001Voice {
constexpr char destination[] = CT001_DISPATCH_PHONE;
constexpr bool digit(char c) { return c >= '0' && c <= '9'; }
constexpr bool digits(const char *s) { return !*s || (digit(*s) && digits(s + 1)); }
static_assert(sizeof(destination) == 13 && destination[0] == '+' && destination[1] == '8' &&
              destination[2] == '4' && digits(destination + 3), "Configure the dispatch mobile in dispatch_phone.h");

inline bool validId(const char *s) {
  if (strlen(s) != 36) return false;
  for (int i = 0; i < 36; ++i) {
    if (i == 8 || i == 13 || i == 18 || i == 23) {
      if (s[i] != '-') return false;
    } else if (!isxdigit(static_cast<unsigned char>(s[i]))) return false;
  }
  return true;
}

// The MQTT callback only queues work. All AT operations run on the same
// loop as the TinyGSM data client, outside the callback.
class Controller {
  enum class Phase { idle, pending, dialing, ringing, connected, hangingUp };
  Phase phase = Phase::idle;
  Preferences store;
  bool ready = false;
  String callId;
  int64_t expiresAt = 0;
  uint64_t started = 0;
  uint64_t nextPoll = 0;
  uint64_t nextEvent = 0;
  const char *stopReason = "ended";
  unsigned stopAttempts = 0;
  unsigned emptyPolls = 0;
  using Uuid = void (*)(char *);
  Uuid newId = nullptr;

  // A cancellation may arrive before the corresponding start. Never evict
  // an unexpired identifier, including across reboots or lost MQTT ACKs.
  bool claim(const String &id, int64_t now, int64_t until) {
    String slot;
    for (unsigned i = 0; i < 8; ++i) {
      String key = "seen" + String(i);
      String old = store.getString(key.c_str(), "");
      if (old.startsWith(id)) return false;
      if (old.length() <= 36 || strtoll(old.c_str() + 36, nullptr, 10) < now) slot = key;
    }
    if (!slot.length()) return false;
    String value = id + String(static_cast<unsigned long>(until));
    return store.putString(slot.c_str(), value) == value.length();
  }

  void report(const char *state) {
    Serial.printf("[VOICE] call=%s state=%s\n", callId.c_str(), state);
    JsonDocument event;
    char id[37];
    newId(id);
    event["schema_version"] = 1;
    event["device_code"] = MqttTest::DEVICE_CODE;
    event["type"] = "voice_call_status";
    event["event_id"] = id;
    event["payload"]["call_id"] = callId;
    event["payload"]["state"] = state;
    event["payload"]["target_role"] = "dispatcher";
    const time_t now = time(nullptr);
    if (now > 1700000000) {
      char stamp[32];
      Ct001Relay::formatIsoUtc(now, stamp);
      event["measured_at"] = stamp;
    } else event["measured_at"] = nullptr;
    String bytes;
    serializeJson(event, bytes);
    // Persist the latest observation until the matching database sync ACK.
    if (store.putString("status", bytes) != bytes.length()) Serial.println("[VOICE] status storage failed");
    nextEvent = 0;
  }

  void finish(const char *state) {
    report(state);
    store.remove("active");
    phase = Phase::idle;
    callId = "";
  }

  void requestHangup(const char *reason) {
    phase = Phase::hangingUp;
    stopReason = reason;
    stopAttempts = 0;
    nextPoll = 0;
  }

  void pollCall(TinyGsm &modem, uint64_t now) {
    modem.sendAT("+CLCC");
    String response;
    if (modem.waitResponse(350L, response) != 1) return;
    int pos = response.indexOf("+CLCC:");
    int index, direction, state, mode;
    if (pos < 0) {
      if (now - started > 2500 && ++emptyPolls >= 2) {
        finish(phase == Phase::connected ? "ended" : "disconnected");
      }
      return;
    }
    emptyPolls = 0;
    if (sscanf(response.c_str() + pos, "+CLCC: %d,%d,%d,%d", &index, &direction, &state, &mode) != 4 ||
        direction != 0 || mode != 0) return;
    if (state == 0 && phase != Phase::connected) {
      phase = Phase::connected;
      report("connected");
    } else if (state == 3 && phase == Phase::dialing) {
      phase = Phase::ringing;
      report("ringing");
    }
  }

 public:
  void begin(Uuid uuid) {
    newId = uuid;
    ready = store.begin("ct-voice", false);
    if (!ready) {
      Serial.println("[VOICE] storage unavailable");
      return;
    }
    callId = store.getString("active", "");
    if (callId.length()) requestHangup("interrupted");
  }

  bool active() const { return phase != Phase::idle; }

  void receive(const JsonDocument &cmd, bool clockReady, int64_t now) {
    const char *id = cmd["call_id"] | "";
    const char *type = cmd["type"] | "";
    if (!ready || cmd["schema_version"] != 1 || cmd["device_code"] != MqttTest::DEVICE_CODE ||
        cmd["target_role"] != "dispatcher" || !validId(id)) return;
    if (strcmp(type, "cancel_voice_call") == 0 && callId == id) {
      if (phase == Phase::pending) finish("cancelled");
      else requestHangup("cancelled");
      return;
    }
    int64_t issued, expires;
    if (!clockReady || !Ct001Relay::parseIsoUtcSec(cmd["issued_at"] | "", issued) ||
        !Ct001Relay::parseIsoUtcSec(cmd["expires_at"] | "", expires) ||
        issued > now + 2 || expires <= now || expires <= issued || expires - issued > 30) return;
    if (!claim(id, now, expires + 30)) return;
    if (strcmp(type, "start_voice_call") != 0) return;
    if (active()) {
      Serial.println("[VOICE] modem busy");
      return;
    }
    callId = id;
    expiresAt = expires;
    phase = Phase::pending;
  }

  void service(TinyGsm &modem, uint64_t now, bool online) {
    if (phase == Phase::idle) return;
    if (phase == Phase::pending) {
      if (!online || time(nullptr) >= expiresAt) return finish("expired");
      if (store.putString("active", callId) != callId.length()) return finish("storage_error");
      started = now;
      nextPoll = now + 1000;
      phase = Phase::dialing;
      emptyPolls = 0;
      // Never take a phone number from MQTT, the driver's profile or trip data.
      modem.sendAT("D", destination, ";");
      const int result = modem.waitResponse(400L, "OK", "BUSY", "NO ANSWER", "NO CARRIER", "ERROR");
      if (result == 2) return finish("busy");
      if (result == 3) return finish("no_answer");
      if (result == 4 || result == 5) return finish("failed");
      // Some firmware sends OK only after pickup. Poll instead of redialing.
      report("dialing");
      return;
    }
    if (phase != Phase::hangingUp && (now - started >= CALL_MAX_MS ||
        (phase != Phase::connected && now - started >= CALL_RING_MS))) {
      requestHangup(phase == Phase::connected ? "ended" : "ring_timeout");
    }
    if (now < nextPoll) return;
    nextPoll = now + 1000;
    if (phase != Phase::hangingUp) return pollCall(modem, now);
    modem.sendAT(stopAttempts == 0 ? "+CHUP" : "H");
    const int result = modem.waitResponse(450L, "OK", "NO CARRIER", "ERROR");
    if (result == 1 || result == 2) return finish(stopReason);
    if (++stopAttempts >= 3) finish("hangup_unconfirmed");
  }

  void publish(PubSubClient &client, const char *topic, uint64_t now) {
    if (!ready || now < nextEvent) return;
    nextEvent = now + 5000;
    String bytes = store.getString("status", "");
    if (bytes.length()) client.publish(topic, bytes.c_str(), false);
  }

  void acknowledge(const JsonDocument &ack) {
    if (!ready || ack["schema_version"] != 1 || ack["kind"] != "event" ||
        ack["device_code"] != MqttTest::DEVICE_CODE) return;
    JsonDocument d;
    if (!deserializeJson(d, store.getString("status", "")) &&
        d["event_id"] == ack["message_id"]) store.remove("status");
  }
};
}  // namespace Ct001Voice
