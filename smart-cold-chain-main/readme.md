# Cold-chain ESP32 firmware (phần 1: ESP32 + MQTT)

## 1. Chạy Mosquitto
```bash
cd mosquitto
touch passwd
docker run --rm -it -v "$PWD:/mosquitto/config" eclipse-mosquitto \
  mosquitto_passwd -c /mosquitto/config/passwd esp32
docker compose up -d
```
Sửa `MQTT_HOST`, `MQTT_USER`, `MQTT_PASS` trong `src/config.h` cho khớp.

## 2. Đấu nối (ESP32 DevKit V1)
| Thiết bị | Chân ESP32 | Ghi chú |
|---|---|---|
| DS18B20 (DATA) | GPIO4 | trở kéo 4.7k lên 3V3 |
| DHT22 (DATA) | GPIO27 | |
| Reed switch | GPIO33 + GND | cửa đóng = mạch kín |
| NEO-6M TX / RX | GPIO16 / GPIO17 | TX module nối RX ESP32 |
| SIM7600 TXD / RXD | GPIO26 / GPIO25 | chỉ khi `NET_MODE 1`, cấp nguồn riêng 5V/2A |
| SD (CS/SCK/MISO/MOSI) | 5 / 18 / 19 / 23 | module SD dùng mức 3.3V hoặc có level shifter |
| TEC (gate MOSFET) | GPIO32 | MOSFET logic-level, nguồn 12V riêng, bắt buộc có tản nhiệt + quạt mặt nóng |

Chung GND giữa tất cả nguồn.

## 3. Topic MQTT
| Topic | Hướng | Retained | Nội dung |
|---|---|---|---|
| `coldchain/<id>/telemetry` | ESP32 → broker | không | dữ liệu cảm biến (JSON) |
| `coldchain/<id>/status` | ESP32 → broker | có | `online` / `offline` (LWT) |
| `coldchain/<id>/alert` | ESP32 → broker | không | sự kiện đổi mức cảnh báo |
| `coldchain/<id>/config` | ESP32 → broker | có | cấu hình đang áp dụng |
| `coldchain/<id>/cmd/config` | broker → ESP32 | không | đặt cấu hình mới |
| `coldchain/<id>/cmd/ack` | ESP32 → broker | không | kết quả áp dụng lệnh |

Telemetry:
```json
{"device_id":"coldchain-01","ts":1767000000,"temp":4.25,"hum":78.5,"door":0,
 "gps_fix":true,"lat":10.762622,"lon":106.660172,"speed":0,"tec":0,"alert":"ok"}
```
Bản ghi được đồng bộ lại từ SD có thêm `"buffered":true`.
`alert` ∈ `ok, temp_low, temp_high, temp_critical, door_open, sensor_fail`.

Đặt cấu hình (phần AI/backend sau này sẽ publish vào đây):
```json
{"setpoint":4,"temp_min":0,"temp_max":8,"temp_critical":12}
```
Điều kiện hợp lệ: `temp_min < setpoint < temp_max < temp_critical`. Cấu hình lưu vào NVS, giữ nguyên sau khi mất điện.

## 4. Test
```bash
mosquitto_sub -h <host> -u esp32 -P <pass> -t 'coldchain/#' -v
mosquitto_pub -h <host> -u esp32 -P <pass> -t coldchain/coldchain-01/cmd/config \
  -m '{"setpoint":-18,"temp_min":-22,"temp_max":-15,"temp_critical":-10}'
```
Test offline: rút WiFi/tắt Mosquitto 1-2 phút, xem log `[SD]`, bật lại và xem các bản ghi `buffered:true` về.

## 5. Lưu ý
- Backend nên chống trùng theo `(device_id, ts)`: nếu ESP32 reset giữa lúc đồng bộ SD thì có thể gửi lại một số bản ghi.
- `PubSubClient` chỉ publish QoS 0. Muốn QoS 1 thì cần đổi thư viện (esp-mqtt, AsyncMqttClient).
- Chưa có giờ hợp lệ (chưa NTP, chưa có GPS fix) thì `ts = 0`. Backend dùng thời điểm nhận thay thế.
- Gọi điện từ module SIM cần SIM/module hỗ trợ thoại (thường là VoLTE) ở nhà mạng của bạn, nên test sớm.
- Chưa bật TLS. Khi lên server thật dùng cổng 8883 và `WiFiClientSecure`. Cloudflare không proxy MQTT thô, cần bản ghi DNS-only.