#pragma once

#include <WebServer.h>
#include <mbedtls/md.h>

namespace Ct001Recovery {
static std::atomic<bool> requested{false};

// The sensor loop samples BOOT even while a modem operation is blocking.
inline void readButton(uint64_t now) {
  static uint64_t pressedAt = 0;
  static bool fired = false;
  if (digitalRead(0) == HIGH) {
    pressedAt = 0;
    fired = false;
  } else if (!pressedAt) {
    pressedAt = now;
  } else if (!fired && now - pressedAt >= 5000) {
    requested = true;
    fired = true;
  }
}

inline bool open() {
  const char context[] = "CT-001 recovery";
  unsigned char digest[32];
  if (mbedtls_md_hmac(mbedtls_md_info_from_type(MBEDTLS_MD_SHA256), NETWORK_KEY,
                      sizeof(NETWORK_KEY), reinterpret_cast<const uint8_t *>(context),
                      sizeof(context) - 1, digest)) return false;
  char password[21];
  for (unsigned i = 0; i < 10; ++i) snprintf(password + 2 * i, 3, "%02x", digest[i]);
  WiFi.disconnect(false, false);
  if (!WiFi.softAP("CT-001-Setup", password, 1, false, 1)) return false;
  WebServer server(80);
  char token[37];
  uuid(token);
  bool accepted = false;
  server.on("/", HTTP_GET, [&]() {
    server.sendHeader("Cache-Control", "no-store");
    server.sendHeader("X-Frame-Options", "DENY");
    server.send(200, "text/html; charset=utf-8",
      String("<!doctype html><html lang=vi><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'>"
             "<title>CT-001</title><style>body{font:16px system-ui;max-width:24rem;margin:2rem auto;padding:1rem;color:#172b44}"
             "input,button{display:block;width:100%;padding:12px;margin:8px 0 16px;box-sizing:border-box;font:inherit}"
             "button{background:#0369a1;color:white;border:0;border-radius:8px}</style>"
             "<h2>CT-001 · Khôi phục Wi-Fi</h2><form method=post><input type=hidden name=token value='") +
      token + "'><label>Tên Wi-Fi<input name=ssid maxlength=32 required></label>"
      "<label>Mật khẩu<input name=pass type=password autocomplete=new-password minlength=8 maxlength=63 required></label>"
      "<button>Thử kết nối và bật AUTO</button></form></html>");
  });
  server.on("/", HTTP_POST, [&]() {
    server.sendHeader("Cache-Control", "no-store");
    if (server.arg("token") != token || !network.localTrial(server.arg("ssid"), server.arg("pass"))) {
      server.send(400, "text/plain; charset=utf-8", "Hãy kiểm tra thông tin và tải lại trang.");
      return;
    }
    accepted = true;
    server.send(202, "text/plain; charset=utf-8",
                "ESP32 đang thử mạng mới. Kiểm tra kết quả trên ColdTrack sau khi điện thoại có Internet.");
  });
  server.begin();
  const uint64_t until = monotonicMs() + 180000;
  while (!accepted && monotonicMs() < until) {
    server.handleClient();
    delay(10);
  }
  server.stop();
  WiFi.softAPdisconnect(true);
  WiFi.mode(WIFI_STA);
  return accepted;
}
}  // namespace Ct001Recovery
