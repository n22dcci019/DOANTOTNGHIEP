#pragma once

// ===================== ĐỊNH DANH THIẾT BỊ =====================
#define DEVICE_ID "coldchain-01"

// ===================== MẠNG =====================
// 0 = WiFi (dev/demo)   1 = 4G qua module SIM7600 (TinyGSM)
#define NET_MODE 0

#define WIFI_SSID "PMUC"
#define WIFI_PASS "PMUCPMUC"

#define APN "v-internet"          // Viettel: v-internet | Vinaphone: m3-world | Mobifone: m-wap

// ===================== MQTT (Mosquitto) =====================
#define MQTT_HOST "192.168.1.10"  // IP máy chạy Mosquitto
#define MQTT_PORT 1883
#define MQTT_USER "esp32"
#define MQTT_PASS "change_me"

// ===================== CHU KỲ / NGƯỠNG MẶC ĐỊNH =====================
#define TELEMETRY_INTERVAL_MS  5000UL
#define DEFAULT_SETPOINT       4.0f    // °C, mục tiêu điều khiển TEC
#define DEFAULT_TEMP_MIN       0.0f    // dưới mức này -> cảnh báo temp_low
#define DEFAULT_TEMP_MAX       8.0f    // trên mức này -> cảnh báo temp_high
#define DEFAULT_TEMP_CRITICAL  12.0f   // nguy hiểm -> temp_critical (+ gọi điện nếu 4G)

#define DOOR_OPEN_ALERT_MS     60000UL   // cửa mở quá 60s -> cảnh báo
#define CRITICAL_HOLD_MS       30000UL   // quá ngưỡng nguy hiểm liên tục 30s mới gọi
#define CALL_COOLDOWN_MS       600000UL  // tối thiểu 10 phút giữa 2 cuộc gọi
#define CALL_RING_MS           25000UL   // đổ chuông 25s rồi tự cúp
#define ALERT_PHONE            "+84900000000"

// ===================== SD CARD (đệm offline) =====================
#define BUF_FILE        "/buffer.jsonl"
#define MAX_BUF_BYTES   (200UL * 1024UL * 1024UL)
#define FLUSH_BATCH     10   // số bản ghi đồng bộ lại mỗi vòng

// ===================== ĐIỀU KHIỂN TEC (relay) =====================
#define TEC_RELAY_ACTIVE_LOW  1      // module relay kích mức thấp (phổ biến) = 1; kích mức cao = 0
#if TEC_RELAY_ACTIVE_LOW
  #define RELAY_ON   LOW
  #define RELAY_OFF  HIGH
#else
  #define RELAY_ON   HIGH
  #define RELAY_OFF  LOW
#endif
#define TEC_DEADBAND        0.5f     // bật khi T > setpoint + 0.5, tắt khi T < setpoint - 0.5
#define TEC_MIN_SWITCH_MS   30000UL  // tối thiểu 30s giữa 2 lần đổi trạng thái (bảo vệ relay)

// ===================== CHÂN GPIO (ESP32 DevKit V1) =====================
#define PIN_DS18B20   4    // DS18B20 + trở kéo 4.7k lên 3V3
#define PIN_DHT       27   // DHT22
<<<<<<< HEAD
#define PIN_DOOR_TRIG  13
=======
#define PIN_DOOR_TRIG  12     
>>>>>>> 186107030cd536af9faf4bfb0409ecda9e0a468a
#define PIN_DOOR_ECHO  34
#define DOOR_OPEN_CM   15   // xa hơn mức này = cửa mở (chỉnh theo vị trí gắn)
#define PIN_TEC       32   // gate MOSFET (IRLZ44N...) điều khiển sò lạnh
#define PIN_LED       2

#define PIN_GPS_RX    16   // ESP32 RX  <- NEO-6M TX
#define PIN_GPS_TX    17   // ESP32 TX  -> NEO-6M RX

#define PIN_SIM_RX    26   // ESP32 RX  <- SIM7600 TXD
#define PIN_SIM_TX    25   // ESP32 TX  -> SIM7600 RXD

#define PIN_SD_CS     18
#define PIN_SD_SCK    19
#define PIN_SD_MISO   5
#define PIN_SD_MOSI   23