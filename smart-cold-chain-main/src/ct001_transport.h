#pragma once

// Only networkTask owns these clients and the modem UART. A new session_seq
// fences late LWTs from the previous connection on every transport change.
namespace {
using Mode = Ct001Network::Mode;
using Action = Ct001Network::Controller::Action;
constexpr int CELLULAR = -1;
constexpr int CANDIDATE = -2;
int current = CELLULAR;
int rollback = CELLULAR;
bool testing = false;
bool established = false;
bool associationStarted = false;
bool clockStarted = false;
uint64_t associateAt = 0, deadline = 0, scanAt = 0;
unsigned nextProfile = 0;
unsigned visibleProfiles = 0;

bool tryNextProfile() {
  while (nextProfile < network.saved.count && !(visibleProfiles & (1U << nextProfile))) ++nextProfile;
  return nextProfile < network.saved.count;
}

const Ct001Network::Profile &selectedProfile() {
  return current == CANDIDATE ? network.candidate : network.saved.profiles[current];
}

void switchLink(int target, uint64_t timeout) {
  if (mqtt.connected()) mqtt.disconnect();
  if (usingWifi) {
    tls.stop();
    WiFi.disconnect(false, false);
  }
  usingWifi = target != CELLULAR;
  current = target;
  if (usingWifi) mqtt.setClient(tls);
  else mqtt.setClient(simTls);
  established = false;
  associationStarted = false;
  clockStarted = false;
  simRetryAt = connectRetryAt = 0;
  const uint64_t now = monotonicMs();
  associateAt = now + 250;
  deadline = now + timeout;
  scanAt = now + 60000;
}

void startTransport() {
  nextProfile = 0;
  visibleProfiles = (1U << network.saved.count) - 1;
  if (network.saved.mode != Mode::cellular && network.saved.count) {
    switchLink(nextProfile++, 12000);
  } else {
    switchLink(CELLULAR, 0);
  }
}

void restoreLink() {
  testing = false;
  nextProfile = network.saved.count;
  switchLink(rollback, 12000);
}

void handleAction() {
  if (network.expired()) {
    network.finish("expired");
    return;
  }
  if (network.action == Action::status) {
    network.finish();
    return;
  }
  if (network.action == Action::scan) {
    const int found = WiFi.scanNetworks(false, false, false, 180);
    if (found >= 0) network.collectScan(found);
    WiFi.scanDelete();
    network.finish(found < 0 ? "scan_failed" : nullptr);
    return;
  }
  rollback = current;
  if (network.action == Action::wifi) {
    testing = true;
    switchLink(CANDIDATE, 30000);
    return;
  }
  const bool alreadyConnected = usingWifi ? network.requested == Mode::wifi : network.requested == Mode::cellular;
  if (network.requested == Mode::automatic || alreadyConnected) {
    network.finish();
    scanAt = monotonicMs() + 5000;
  } else if (network.requested == Mode::cellular) {
    testing = true;
    switchLink(CELLULAR, 45000);
  } else if (!network.saved.count) {
    network.finish("no_saved_wifi");
  } else {
    testing = true;
    nextProfile = 1;
    switchLink(0, 12000);
  }
}

void linkTimedOut() {
  if (testing) {
    if (network.action == Action::mode && usingWifi && nextProfile < network.saved.count && !network.expired()) {
      switchLink(nextProfile++, 12000);
      return;
    }
    network.finish(!usingWifi ? "cellular_failed" :
                   WiFi.status() == WL_CONNECTED ? "mqtt_unreachable" : "wifi_failed");
    restoreLink();
  } else if (tryNextProfile()) {
    switchLink(nextProfile++, 12000);
  } else if (network.saved.mode == Mode::wifi) {
    startTransport();
  } else {
    switchLink(CELLULAR, 0);
  }
}

// Keep MQTT on 4G while searching. Only attempt a handover for visible saved APs.
// Move down the priority list if the first visible AP cannot reach the broker.
void searchSavedNetworks(uint64_t now) {
  if (usingWifi || testing || network.saved.mode != Mode::automatic || !network.saved.count || now < scanAt) return;
  scanAt = now + 60000;
  const int count = WiFi.scanNetworks(false, false, false, 180);
  visibleProfiles = 0;
  nextProfile = 0;
  for (unsigned i = 0; i < network.saved.count; ++i) {
    for (int row = 0; row < count; ++row) {
      if (WiFi.SSID(row) == network.saved.profiles[i].ssid) {
        visibleProfiles |= 1U << i;
        break;
      }
    }
  }
  WiFi.scanDelete();
  if (tryNextProfile()) switchLink(nextProfile++, 12000);
}

bool wifiReady(uint64_t now) {
  const auto &profile = selectedProfile();
  if (!associationStarted) {
    if (now < associateAt) return false;
    WiFi.begin(profile.ssid, profile.password);
    associationStarted = true;
    return false;
  }
  if (WiFi.status() != WL_CONNECTED || WiFi.SSID() != profile.ssid) return false;
  if (!clockStarted) {
    configTime(0, 0, "pool.ntp.org", "time.google.com", "time.cloudflare.com");
    clockStarted = true;
  }
  return timeReady.load();
}

void serviceTransport() {
  const uint64_t now = monotonicMs();
  if (dispatchVoice.active()) {
    dispatchVoice.service(modem, now, timeReady.load() && mqtt.connected());
    if (mqtt.connected()) mqtt.loop();
    return;
  }
  if (Ct001Recovery::requested.exchange(false) && !established && !testing && network.action == Action::idle) {
    if (Ct001Recovery::open()) handleAction();
    else startTransport();
    return;
  }
  if (established) {
    if ((usingWifi && WiFi.status() != WL_CONNECTED) || !mqtt.loop()) {
      if (usingWifi && network.saved.mode == Mode::automatic) {
        // Restore the command channel first. Search for another AP from LTE.
        switchLink(CELLULAR, 0);
        scanAt = now + 10000;
      } else if (usingWifi) {
        startTransport();
      } else {
        established = false;
        simRetryAt = connectRetryAt = 0;
      }
      return;
    }
    if (dispatchVoice.active()) return;
    if (network.action != Action::idle) handleAction();
    else searchSavedNetworks(now);
    return;
  }
  if (testing && network.expired()) {
    network.finish("expired");
    restoreLink();
    return;
  }
  if ((usingWifi || testing) && now >= deadline) {
    linkTimedOut();
    return;
  }
  if (!usingWifi && now >= scanAt && network.saved.mode == Mode::automatic && network.saved.count) {
    searchSavedNetworks(now);
    if (usingWifi) return;
  }
  if (now < connectRetryAt) return;
  const bool ready = usingWifi ? wifiReady(now) : ensureCellular(now);
  if (!ready) return;
  if (!connectMqtt()) {
    connectRetryAt = monotonicMs() + 2500;
    return;
  }
  if (testing) {
    const bool newProfile = network.action == Action::wifi;
    if (monotonicMs() >= deadline) {
      network.finish("trial_timeout");
      restoreLink();
      return;
    }
    if (!network.finish()) {
      restoreLink();
      return;
    }
    if (newProfile) current = 0;
    testing = false;
  }
  established = true;
  network.changed();
}
}  // namespace
