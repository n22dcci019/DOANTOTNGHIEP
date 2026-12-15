#pragma once

#include <ArduinoJson.h>
#include <Preferences.h>
#include <WiFi.h>
#include <mbedtls/base64.h>
#include <mbedtls/gcm.h>
#include "network_key.h"
#include "wifi_secrets.h"
#include "ct001_relay.h"

namespace Ct001Network {
constexpr unsigned MAX_PROFILES = 5;
enum class Mode : uint8_t { automatic, wifi, cellular };

inline const char *name(Mode mode) {
  if (mode == Mode::wifi) return "WIFI_ONLY";
  if (mode == Mode::cellular) return "4G_ONLY";
  return "AUTO";
}

struct Profile {
  char ssid[33] = {};
  char password[64] = {};
};

struct Settings {
  Mode mode = Mode::automatic;
  uint8_t count = 0;
  Profile profiles[MAX_PROFILES];
  // Store the successful mutation together with its settings for reboot recovery.
  char lastId[37] = {};
  char issued[25] = {};

  void promote(const Profile &profile) {
    unsigned index = 0;
    while (index < count && strcmp(profile.ssid, profiles[index].ssid)) ++index;
    if (index == count && count < MAX_PROFILES) ++count;
    if (index == MAX_PROFILES) --index;
    for (; index > 0; --index) profiles[index] = profiles[index - 1];
    profiles[0] = profile;
  }
};

inline bool validSsid(const char *s) {
  if (!s || !*s || strlen(s) > 32) return false;
  bool visible = false;
  for (auto p = reinterpret_cast<const unsigned char *>(s); *p; ++p) {
    if (*p < 32 || *p == 127) return false;
    if (*p > 32) visible = true;
  }
  return visible;
}

// The API uses a 96-bit nonce, 128-bit tag and ciphertext in that order.
// A distinct authenticated domain separates local NVS records from commands.
inline bool cryptBox(bool encrypt, const String &aad, uint8_t *box, uint8_t *plain, size_t len) {
  mbedtls_gcm_context ctx;
  mbedtls_gcm_init(&ctx);
  int rc = mbedtls_gcm_setkey(&ctx, MBEDTLS_CIPHER_ID_AES, NETWORK_KEY, 256);
  const auto *header = reinterpret_cast<const uint8_t *>(aad.c_str());
  if (!rc && encrypt) {
    esp_fill_random(box, 12);
    rc = mbedtls_gcm_crypt_and_tag(&ctx, MBEDTLS_GCM_ENCRYPT, len, box, 12, header,
                                   aad.length(), plain, box + 28, 16, box + 12);
  } else if (!rc) {
    rc = mbedtls_gcm_auth_decrypt(&ctx, len, box, 12, header, aad.length(),
                                  box + 12, 16, box + 28, plain);
  }
  mbedtls_gcm_free(&ctx);
  return rc == 0;
}

class Controller {
  Preferences nvs;
  bool writable = false;
  String ack, ackId, event, eventId;
  String scanId;
  JsonDocument nearby;
  uint64_t retryAt = 0, reportAt = 0, scanUntil = 0;
  using Uuid = void (*)(char *);
  Uuid uuid = nullptr;
  String pendingId, issuedAt;
  int64_t expires = 0;
  bool local = false;
  const char *recordKey = "profiles-v1";

  bool persist(Settings &value) {
    uint8_t box[sizeof(Settings) + 28];
    return writable && cryptBox(true, recordKey, box, reinterpret_cast<uint8_t *>(&value), sizeof(value))
      && nvs.putBytes(recordKey, box, sizeof(box)) == sizeof(box);
  }

  void makeAck(const String &id, const char *result, const char *reason) {
    Serial.printf("[NETWORK] result=%s reason=%s\n", result, reason ? reason : "none");
    JsonDocument d;
    char newId[37];
    uuid(newId);
    ackId = newId;
    d["schema_version"] = 1;
    d["device_code"] = MqttTest::DEVICE_CODE;
    d["command_id"] = id;
    d["ack_id"] = ackId;
    d["result"] = result;
    if (reason) d["reason"] = reason;
    else d["reason"] = nullptr;
    ack.clear();
    serializeJson(d, ack);
    retryAt = 0;
  }

  bool decrypt(const JsonDocument &cmd, JsonDocument &params) {
    const char *encoded = cmd["box"] | "";
    uint8_t box[512], plain[512] = {};
    size_t len = 0;
    if (mbedtls_base64_decode(box, sizeof(box), &len, reinterpret_cast<const uint8_t *>(encoded),
                              strlen(encoded)) || len <= 28) return false;
    String aad = String(MqttTest::DEVICE_CODE) + "|" + cmd["command_id"].as<const char *>() +
      "|" + cmd["type"].as<const char *>() + "|" + cmd["issued_at"].as<const char *>() +
      "|" + cmd["expires_at"].as<const char *>();
    if (!cryptBox(false, aad, box, plain, len - 28)) return false;
    // Pass const bytes so ArduinoJson owns the decoded strings.
    return !deserializeJson(params, static_cast<const uint8_t *>(plain), len - 28);
  }

 public:
  enum class Action { idle, status, scan, wifi, mode };
  Action action = Action::idle;
  Settings saved;
  Profile candidate;
  Mode requested = Mode::automatic;

  void begin(Uuid generator) {
    uuid = generator;
    writable = nvs.begin("ct-network", false);
    uint8_t box[sizeof(Settings) + 28];
    Settings recovered;
    if (writable && nvs.isKey(recordKey) && nvs.getBytesLength(recordKey) == sizeof(box) &&
        nvs.getBytes(recordKey, box, sizeof(box)) == sizeof(box) &&
        cryptBox(false, recordKey, box, reinterpret_cast<uint8_t *>(&recovered), sizeof(recovered)) &&
        recovered.count <= MAX_PROFILES) {
      saved = recovered;
    } else if (validSsid(WIFI_SSID) && (strlen(WIFI_PASS) == 0 || (strlen(WIFI_PASS) >= 8 && strlen(WIFI_PASS) <= 63)) &&
               strcmp(WIFI_SSID, "YOUR_WIFI_NAME")) {
      Profile factory;
      strlcpy(factory.ssid, WIFI_SSID, sizeof(factory.ssid));
      strlcpy(factory.password, WIFI_PASS, sizeof(factory.password));
      saved.promote(factory);
    }
    const String interrupted = writable && nvs.isKey("trial") ? nvs.getString("trial", "") : String();
    if (interrupted.length()) {
      pendingId = interrupted;
      if (pendingId == saved.lastId) makeAck(pendingId, "applied", nullptr);
      else makeAck(pendingId, "failed", "interrupted");
    }
  }

  bool receive(const JsonDocument &cmd, int64_t now) {
    const char *type = cmd["type"] | "";
    Action next;
    if (!strcmp(type, "set_wifi")) next = Action::wifi;
    else if (!strcmp(type, "set_network_mode")) next = Action::mode;
    else if (!strcmp(type, "scan_wifi")) next = Action::scan;
    else if (!strcmp(type, "get_network_status")) next = Action::status;
    else return false;

    const char *id = cmd["command_id"] | "";
    const char *issued = cmd["issued_at"] | "";
    const bool mutation = next == Action::wifi || next == Action::mode;
    int64_t start, end;
    JsonDocument params;
    if (cmd["schema_version"] != 1 || cmd["device_code"] != MqttTest::DEVICE_CODE ||
        !Ct001Voice::validId(id) || strlen(issued) != 24 ||
        !Ct001Relay::parseIsoUtcSec(issued, start) ||
        !Ct001Relay::parseIsoUtcSec(cmd["expires_at"] | "", end) ||
        end - start != (mutation ? 120 : 30)) {
      Serial.println("[NETWORK] invalid command header");
      return true;
    }
    if (start > now + 2 || end <= now) {
      Serial.println("[NETWORK] command outside validity window");
      return true;
    }
    if (!decrypt(cmd, params)) {
      Serial.println("[NETWORK] command authentication or decoding failed");
      return true;
    }
    if (pendingId == id) { retryAt = 0; return true; }
    if (action != Action::idle) return true;
    if (mutation && strcmp(issued, saved.issued) <= 0) {
      if (!strcmp(id, saved.lastId)) makeAck(id, "applied", nullptr);
      else makeAck(id, "rejected", "stale_command");
      return true;
    }
    pendingId = id;
    issuedAt = issued;
    expires = end;
    if (next == Action::wifi) {
      const char *ssid = params["ssid"] | "";
      const char *pass = params["password"] | "";
      if (!validSsid(ssid) || (strlen(pass) > 0 && strlen(pass) < 8) || strlen(pass) > 63) {
        makeAck(id, "rejected", "invalid_wifi");
        return true;
      }
      strlcpy(candidate.ssid, ssid, sizeof(candidate.ssid));
      strlcpy(candidate.password, pass, sizeof(candidate.password));
    } else if (next == Action::mode) {
      if (params["mode"] == "AUTO") requested = Mode::automatic;
      else if (params["mode"] == "WIFI_ONLY") requested = Mode::wifi;
      else if (params["mode"] == "4G_ONLY") requested = Mode::cellular;
      else { makeAck(id, "rejected", "invalid_mode"); return true; }
    }
    if (mutation && (!writable || nvs.putString("trial", id) != 36)) {
      candidate = Profile{};
      makeAck(id, "failed", "storage_failed");
      return true;
    }
    Serial.printf("[NETWORK] accepted %s\n", type);
    action = next;
    return true;
  }

  bool localTrial(const String &ssid, const String &pass) {
    if (!writable || action != Action::idle || !validSsid(ssid.c_str()) ||
        ssid.length() != strlen(ssid.c_str()) || pass.length() != strlen(pass.c_str()) ||
        (pass.length() > 0 && pass.length() < 8) || pass.length() > 63) return false;
    strlcpy(candidate.ssid, ssid.c_str(), sizeof(candidate.ssid));
    strlcpy(candidate.password, pass.c_str(), sizeof(candidate.password));
    local = true;
    action = Action::wifi;
    return true;
  }

  bool expired() const { return !local && time(nullptr) >= expires; }

  bool finish(const char *failure = nullptr) {
    if (!failure && expired()) failure = "expired";
    if (!failure && (action == Action::mode || action == Action::wifi)) {
      Settings updated = saved;
      if (action == Action::mode) updated.mode = requested;
      else {
        updated.promote(candidate);
        if (updated.mode == Mode::cellular) updated.mode = Mode::automatic;
      }
      if (local) updated.mode = Mode::automatic;
      else {
        strlcpy(updated.lastId, pendingId.c_str(), sizeof(updated.lastId));
        strlcpy(updated.issued, issuedAt.c_str(), sizeof(updated.issued));
      }
      if (!persist(updated)) failure = "storage_failed";
      else saved = updated;
    }
    candidate = Profile{};
    action = Action::idle;
    if (!local) makeAck(pendingId, failure ? "failed" : "applied", failure);
    local = false;
    changed();
    return !failure;
  }

  void collectScan(int count) {
    nearby.clear();
    auto list = nearby.to<JsonArray>();
    for (int i = 0; i < count && list.size() < 12; ++i) {
      String ssid = WiFi.SSID(i);
      if (!validSsid(ssid.c_str())) continue;
      bool duplicate = false;
      for (JsonObject ap : list) if (ap["ssid"] == ssid) duplicate = true;
      if (duplicate) continue;
      JsonObject ap = list.add<JsonObject>();
      ap["ssid"] = ssid;
      ap["rssi"] = WiFi.RSSI(i);
      ap["secured"] = WiFi.encryptionType(i) != WIFI_AUTH_OPEN;
    }
    scanId = pendingId;
    scanUntil = static_cast<uint64_t>(esp_timer_get_time()) / 1000 + 120000;
  }

  void changed() { reportAt = 0; retryAt = 0; event.clear(); }

  void acknowledge(const JsonDocument &sync) {
    if (sync["schema_version"] != 1 || sync["device_code"] != MqttTest::DEVICE_CODE) return;
    if (action == Action::idle && sync["kind"] == "command_ack" && ack.length() && sync["message_id"] == ackId) {
      ack.clear();
      if (writable && nvs.isKey("trial") && nvs.getString("trial", "") == pendingId) nvs.remove("trial");
    }
    if (sync["kind"] == "event" && sync["message_id"] == eventId) event.clear();
  }

  void publish(PubSubClient &client, bool wifi, bool cellularReady, uint64_t now,
               const char *eventsTopic, const char *ackTopic) {
    if (now < retryAt || action != Action::idle) return;
    if (!reportAt || now >= reportAt) {
      char newId[37];
      uuid(newId);
      eventId = newId;
      JsonDocument d;
      d["schema_version"] = 1;
      d["device_code"] = MqttTest::DEVICE_CODE;
      d["type"] = "network_status";
      d["event_id"] = eventId;
      auto payload = d["payload"].to<JsonObject>();
      payload["mode"] = name(saved.mode);
      payload["transport"] = wifi ? "wifi" : "4g";
      payload["ssid"] = nullptr;
      payload["rssi"] = nullptr;
      if (wifi) {
        payload["ssid"] = WiFi.SSID();
        payload["rssi"] = WiFi.RSSI();
      }
      payload["cellular_ready"] = cellularReady;
      auto profiles = payload["saved"].to<JsonArray>();
      for (unsigned i = 0; i < saved.count; ++i) profiles.add(saved.profiles[i].ssid);
      if (now >= scanUntil) {
        scanId.clear();
        nearby.clear();
      }
      if (scanId.length()) {
        payload["scan_id"] = scanId;
        payload["nearby"] = nearby.as<JsonArray>();
      } else {
        payload["scan_id"] = nullptr;
        payload["nearby"].to<JsonArray>();
      }
      event.clear();
      serializeJson(d, event);
      reportAt = now + 60000;
    }
    if (event.length()) client.publish(eventsTopic, event.c_str(), false);
    if (ack.length()) client.publish(ackTopic, ack.c_str(), false);
    retryAt = now + 3000;
  }
};
}  // namespace Ct001Network
