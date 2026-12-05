# Luồng hoạt động hiện tại của firmware

Phạm vi: mã nguồn và cấu hình trong `smart-cold-chain-main`, đọc ngày 2026-12-04. Không build, flash, chạy thiết bị hoặc kiểm thử mạng. Các đường dẫn và số dòng dưới đây tính từ gốc repo firmware, theo nội dung đọc tại thời điểm lập báo cáo. Không dùng backend để suy ra hành vi firmware.

Đã đọc 8 file đầu vào, gồm 2 file trong `src/`. Chỉ tạo tài liệu này. Không có mã nguồn các thư viện phụ thuộc trong các file đã kiểm kê; hành vi nội bộ thư viện không được khẳng định từ tên hàm gọi.

## 1. Cấu trúc

Toàn bộ file hiện có trước khi tạo báo cáo:

| File | Mục đích và nội dung |
|---|---|
| `src/main.cpp` | Chương trình Arduino: cảm biến, mạng, MQTT, SD, NVS, cảnh báo và điều khiển TEC (`src/main.cpp:9–485`). |
| `src/config.h` | Macro định danh, mạng, MQTT, chu kỳ, ngưỡng và chân GPIO; không định nghĩa hàm hoặc biến toàn cục runtime (`src/config.h:1–69`). |
| `platformio.ini` | Môi trường `esp32dev`, nền tảng, framework, tùy chọn build và thư viện (`platformio.ini:1–17`). |
| `readme.md` | Hướng dẫn broker, đấu nối, topic, mẫu dữ liệu và lệnh kiểm tra (`readme.md:1–63`). |
| `mosquitto.conf` | Listener 1883, cấm anonymous, dùng password file, persistence và stdout log (`mosquitto.conf:1–7`). |
| `docker compose.yml` | Container Mosquitto, ánh xạ cổng, file cấu hình/password và volume dữ liệu (`docker compose.yml:1–14`). |
| `.vscode/extensions.json` | Khuyến nghị PlatformIO IDE và hai extension không khuyến nghị (`.vscode/extensions.json:4–9`). |
| `.gitignore` | Bỏ qua `.pio` và một số file/cache VS Code (`.gitignore:1–5`). |

`passwd` được compose tham chiếu nhưng không có trong danh sách file repo đã kiểm kê (`docker compose.yml:10`). Nội dung/mật khẩu broker thực tế: **không có trong mã**.

### Các hàm trong main.cpp

| Nhóm | Hàm chính và vị trí |
|---|---|
| NVS | `loadConfig()` dòng 70; `saveConfig()` dòng 78. |
| Thời gian | `nowEpoch()` dòng 88; `syncTimeFromGPS()` dòng 93. |
| JSON/SD | `r2()` dòng 110; `buildJson()` dòng 112; `bufferToSD()` dòng 128; `flushSD()` dòng 142. |
| MQTT | `publishReading()` dòng 169; `publishAlert()` dòng 175; `publishConfig()` dòng 186; `publishAck()` dòng 197; `onMessage()` dòng 207; `ensureMqtt()` dòng 267. |
| Mạng/tác vụ | `ensureNetwork()` dòng 228; `doAlertCall()` dòng 287, chỉ biên dịch nhánh SIM; `netTask()` dòng 295. |
| Cảm biến/điều khiển | `evalAlert()` dòng 321; `controlTEC()` dòng 353; `readDoorOpen()` dòng 376; `sampleAndQueue()` dòng 399. |
| Arduino | `setup()` dòng 425; `loop()` dòng 466. |

Các biến toàn cục đáng chú ý:

- Nhánh SIM: `SerialAT(1)`, `modem(SerialAT)`, `netClient(modem)`; nhánh còn lại: `WiFiClient netClient` (`src/main.cpp:24–33`).
- `mqtt(netClient)`, `oneWire`, `ds`, `dht`, `gps`, `SerialGPS(2)`, `prefs` (`src/main.cpp:52–58`).
- `cfg`; `sdOk=false`; `hasBacklog=false`; `flushPos=0`; `volatile bool callRequest=false`; hai queue handle và sáu chuỗi topic (`src/main.cpp:60–67`).
- `lastSample=0`, `convPending=false` là biến static phạm vi file (`src/main.cpp:422–423`).
- `AlertLevel` và `ALERT_NAME` định nghĩa sáu mức; `Reading` chứa timestamp, cảm biến, GPS, TEC, alert; `AlertEvt` chứa `ts/level/temp`; `Config` chứa bốn float (`src/main.cpp:36–49`).

### Phiên bản khai báo

`platform=espressif32@6.9.0`, board `esp32dev`, framework `arduino`, monitor 115200, `lib_ldf_mode=chain+`, build flag `-DCORE_DEBUG_LEVEL=0` (`platformio.ini:3–8`). Đây là cấu hình khai báo; phiên bản Arduino core thực sự được cài/resolve: **không có trong mã**. Comment dòng 2 nói ghim core Arduino 2.x.

| Thư viện | Ràng buộc phiên bản khai báo | Nguồn |
|---|---|---|
| knolleary/PubSubClient | `^2.8` | `platformio.ini:10` |
| bblanchon/ArduinoJson | `^7.0.4` | `platformio.ini:11` |
| paulstoffregen/OneWire | `^2.3.8` | `platformio.ini:12` |
| milesburton/DallasTemperature | `^3.9.1` | `platformio.ini:13` |
| adafruit/DHT sensor library | `^1.4.6` | `platformio.ini:14` |
| adafruit/Adafruit Unified Sensor | `^1.1.14` | `platformio.ini:15` |
| mikalhart/TinyGPSPlus | `^1.0.3` | `platformio.ini:16` |
| vshymanskyy/TinyGSM | `^0.12.0` | `platformio.ini:17` |

Các dấu `^` được giữ nguyên; phiên bản thư viện đã cài thực tế: **không có trong mã**.

## 2. Khởi động — setup()

Thứ tự chính xác theo mã:

1. `Serial.begin(115200)` (`src/main.cpp:426`).
2. GPIO cửa TRIG OUTPUT, ECHO INPUT, LED OUTPUT, theo thứ tự (`src/main.cpp:427–429`).
3. Ghi `RELAY_OFF` ra chân TEC, rồi mới đặt chân TEC OUTPUT (`src/main.cpp:431–432`).
4. `loadConfig()` (`src/main.cpp:434`). Hàm mở namespace NVS `coldchain` ở chế độ đọc, đọc `sp/min/max/crit` với mặc định tương ứng rồi đóng (`src/main.cpp:70–76`).
5. Tạo base `coldchain/` + `DEVICE_ID`; gán lần lượt telemetry, status, alert, cmd/config, config, cmd/ack (`src/main.cpp:436–442`).
6. Khởi tạo UART GPS; `ds.begin()`; tắt chờ chuyển đổi DS; `dht.begin()` (`src/main.cpp:444–447`).
7. `SPI.begin(...)`; `SD.begin(...)` gán `sdOk`; in kết quả; nếu SD thành công thì kiểm tra tồn tại file đệm và gán `hasBacklog` (`src/main.cpp:449–452`).
8. Đặt MQTT server; callback `onMessage`; buffer 512; keepalive 30 (`src/main.cpp:454–457`).
9. Tạo `readQ`, sau đó `alertQ` (`src/main.cpp:459–460`).
10. Gán `lastSample=millis()-TELEMETRY_INTERVAL_MS` (`src/main.cpp:462`).
11. Tạo tác vụ mạng (`src/main.cpp:463`).

```text
setup [main.cpp:425]
  -> Serial + GPIO [426–432]
  -> loadConfig/NVS [434;70–76]
  -> tạo topic [436–442]
  -> UART GPS -> DS -> DHT [444–447]
  -> SPI -> SD -> phát hiện backlog [449–452]
  -> cấu hình mqtt [454–457]
  -> tạo readQ -> alertQ [459–460]
  -> đặt mốc lấy mẫu -> tạo netTask [462–463]
```

### Phần cứng

| Thành phần | Cấu hình/khởi tạo | Nguồn |
|---|---|---|
| Serial log | 115200; số UART/chân cụ thể không được đặt tường minh trong mã ứng dụng | `src/main.cpp:426` |
| GPS | `HardwareSerial(2)`; 9600, `SERIAL_8N1`, RX16/TX17 | `src/main.cpp:57,444`; `src/config.h:60–61` |
| SIM7600 | `HardwareSerial(1)`; 115200, `SERIAL_8N1`, RX26/TX25; khởi tạo trong `ensureNetwork`, không nằm trong setup | `src/main.cpp:24–30,233`; `src/config.h:63–64` |
| DS18B20 | OneWire GPIO4; `ds.begin()` và `setWaitForConversion(false)` | `src/main.cpp:53–54,445–446`; `src/config.h:52` |
| DHT22 | GPIO27, đối tượng loại DHT22; `dht.begin()` | `src/main.cpp:55,447`; `src/config.h:53` |
| Cửa | TRIG13 OUTPUT, ECHO34 INPUT | `src/main.cpp:427–428`; `src/config.h:54–55` |
| TEC | GPIO32 OUTPUT, mức khởi động OFF; active-low hiện tại nên OFF=HIGH | `src/main.cpp:431–432`; `src/config.h:40–47,57` |
| LED | GPIO2 OUTPUT | `src/main.cpp:429`; `src/config.h:58` |
| SD/SPI | SCK18, MISO19, MOSI23, CS5 | `src/main.cpp:449–450`; `src/config.h:66–69` |

Khởi tạo I2C: **không có trong mã** (`src/main.cpp:425–464`).

### FreeRTOS và đồng bộ

Chỉ có một lời gọi tạo task tường minh: `xTaskCreatePinnedToCore(netTask, "net", 10240, nullptr, 1, nullptr, 0)`: entry `netTask`, tên `net`, tham số null, stack truyền vào 10240, ưu tiên 1, không lưu handle, core 0. Đơn vị stack không được định nghĩa trong mã repo này (`src/main.cpp:463`).

| Đối tượng | Tạo | Producer | Consumer |
|---|---|---|---|
| `readQ` | 30 phần tử `sizeof(Reading)` (`src/main.cpp:459`) | `sampleAndQueue`, gửi không chờ; lỗi chỉ in cảnh báo (`src/main.cpp:416`) | `netTask`, chờ tối đa 100 ms cho một phần tử (`src/main.cpp:307`) |
| `alertQ` | 8 phần tử `sizeof(AlertEvt)` (`src/main.cpp:460`) | `evalAlert`, gửi không chờ, không kiểm tra kết quả (`src/main.cpp:344–347`) | `netTask`, lấy liên tục không chờ cho đến hết (`src/main.cpp:302–304`) |

Mutex, semaphore, critical section: **không có trong mã**. Kết quả tạo queue/task không được kiểm tra tại các lời gọi (`src/main.cpp:459–463`).

## 3. loop() và các tác vụ

| Tác vụ/ngữ cảnh | Chu kỳ | Tài nguyên dùng | Ưu tiên | Lõi |
|---|---|---|---|---|
| Arduino `loop()` | Mỗi vòng có `delay(1)`; lấy mẫu theo mốc 5000 ms và chờ chuyển đổi tối thiểu 800 ms | GPS UART, DS/OneWire, DHT, GPIO cửa, clock, cfg đọc, relay/LED, hai queue gửi, `mqtt.connected()` | Không có trong mã | Comment ghi core 1; không có lời gọi ghim loop trong mã ứng dụng |
| `netTask`, tên `net` | Vòng vô hạn, nhận readQ tối đa 100 ms, cuối vòng `vTaskDelay(1)`; thời lượng còn phụ thuộc các hàm gọi | Wi-Fi hoặc SIM/UART1, netClient/MQTT, SD/SPI, cfg đọc/ghi, NVS, hai queue nhận, callRequest | 1 | 0 |

Nguồn bảng: `src/main.cpp:5–6,295–318,399–418,459–484`; `src/config.h:22`. Không có task riêng cho SD, GPS, cảm biến hoặc cuộc gọi trong mã này.

### Vòng lặp chính

```text
loop [main.cpp:466]
  -> đọc hết byte GPS đang có, gps.encode [467]
  -> now=millis [469]
  -> nếu >30 s từ lần kiểm tra giờ: syncTimeFromGPS [470–471]
  -> nếu chưa chờ DS và đủ 5 s: requestTemperatures, đặt pending [473–476]
  -> nếu đang pending và đủ 800 ms: bỏ pending, sampleAndQueue [478–480]
       -> DS -> DHT -> cửa -> GPS snapshot -> epoch [401–412]
       -> evalAlert -> controlTEC -> gửi readQ -> log [413–418]
  -> LED=mqtt.connected [483]
  -> delay(1) [484]
```

Mốc `lastSample` đặt lúc yêu cầu chuyển đổi, không phải lúc gửi xong; lần đầu được chuẩn bị để yêu cầu chuyển đổi ngay, nhưng lấy Reading vẫn chờ nhánh 800 ms (`src/main.cpp:462,473–480`). Không dùng `vTaskDelayUntil` hoặc cơ chế đảm bảo chu kỳ cứng trong hai vòng (`src/main.cpp:295–318,466–485`).

`netTask` gọi theo thứ tự: `ensureNetwork`; nếu mạng up thì `ensureMqtt`; nếu MQTT connected thì `mqtt.loop`; vét alertQ; nhận một Reading để publish/ghi SD, hoặc nếu hết thời gian nhận và MQTT connected thì flush SD; xử lý cờ gọi điện ở nhánh SIM; delay một tick (`src/main.cpp:297–316`).

### Đường truy cập SIM7600

- Trực tiếp từ `netTask -> ensureNetwork`: `modem.init/isGprsConnected/isNetworkConnected/waitForNetwork/gprsConnect`; UART AT bắt đầu tại đây (`src/main.cpp:228–243,297`).
- Trực tiếp từ `netTask -> doAlertCall`: `modem.callNumber/callHangup` (`src/main.cpp:287–291,314`).
- Gián tiếp: ở nhánh SIM, `mqtt` được xây trên `TinyGsmClient(modem)`; các lời gọi MQTT trong `netTask`, các hàm publish/flush và callback đi qua đối tượng client này (`src/main.cpp:24–30,52,142–224,267–314`).
- `loop()` cũng gọi `mqtt.connected()` để cập nhật LED; đây là đường truy cập đối tượng MQTT/client chung từ ngữ cảnh khác (`src/main.cpp:483`). Việc `connected()` thực sự gửi lệnh AT nào, có gọi modem ở mỗi lần hay không: **không có trong mã** thư viện được cung cấp trong repo. Không thể kết luận modem chỉ được chạm từ `netTask` dựa riêng mã ứng dụng.
- Với cấu hình hiện tại `NET_MODE=0`, đối tượng modem và hàm gọi điện bị loại bởi tiền xử lý (`src/config.h:8`; `src/main.cpp:24–33,286–293,313–315`).

### cfg đọc/ghi và khóa

`cfg` khai báo toàn cục (`src/main.cpp:60`). `setup -> loadConfig` ghi bốn trường trước khi tạo task; `onMessage` sao chép cfg rồi ghi toàn bộ `cfg=n` trong đường xử lý MQTT; `saveConfig`, `publishConfig`, log callback đọc cfg (`src/main.cpp:70–84,186–194,210–224,434,463`). `loop -> sampleAndQueue -> evalAlert` đọc ba ngưỡng, `controlTEC` đọc setpoint (`src/main.cpp:329–331,361,413–414`). Khóa bảo vệ cfg: **không có trong mã** tại các vị trí này.

## 4. Chọn Wi-Fi hay SIM7600

Chọn lúc biên dịch bằng `#if NET_MODE == 1`; hiện `#define NET_MODE 0`, nên nhánh đang chọn là Wi-Fi. Nhánh `#else` áp dụng cho các giá trị khác 1, không chỉ 0 (`src/config.h:7–8`; `src/main.cpp:24–33,228–265`). Cờ chọn mạng runtime, chuyển mạng tự động và fallback Wi-Fi sang 4G: **không có trong mã**. `callRequest` là cờ yêu cầu gọi, không chọn kết nối (`src/main.cpp:64,313–315,338`).

Wi-Fi: lần đầu đặt STA, bật auto reconnect, gọi `WiFi.begin`; khi connected khởi tạo NTP một lần và trả true; khi chưa connected và hơn 15000 ms từ mốc trước thì disconnect/begin lại (`src/main.cpp:245–263`).

SIM: nếu modem chưa init thì bắt đầu UART, gọi `modem.init`; init lỗi delay 3000 ms và trả false. Sau init, nếu GPRS connected thì trả true; nếu chưa và chưa đủ 15000 ms từ lần thử trước thì trả false; khi thử, kiểm tra mạng, chờ mạng với đối số 20000L nếu cần, rồi `gprsConnect(APN,"","")`. APN hiện `v-internet`; username/password APN truyền rỗng (`src/main.cpp:230–243`; `src/config.h:13`).

## 5. Kết nối MQTT

`setup` cấu hình broker `192.168.1.10:1883`, callback `onMessage`, buffer 512 và keepalive 30. `ensureMqtt()` chạy trong `netTask` sau `ensureNetwork()` trả true (`src/config.h:16–19`; `src/main.cpp:454–457,297–299`).

Hàm kết nối dùng `mqtt.connected()` và static `lastTry`: connected thì thoát; nếu có mốc thử và chưa đủ 5000 ms thì thoát; còn lại đặt mốc mới và gọi `mqtt.connect`. Không có enum máy trạng thái hoặc backoff tăng dần; đây là retry khoảng cố định tính từ lúc bắt đầu lần thử trước, còn thời gian thực tế phụ thuộc các hàm gọi (`src/main.cpp:267–282`).

Client ID là `DEVICE_ID + "-" + String((uint32_t)ESP.getEfuseMac(), HEX)`. Xác thực bằng `MQTT_USER="esp32"`, `MQTT_PASS="change_me"` (`src/main.cpp:273,276`; `src/config.h:18–19`). TLS/CA/client secure: **không có trong mã**; các client được khai báo là WiFiClient hoặc TinyGsmClient (`src/main.cpp:24–33`).

LWT đặt ngay trong `mqtt.connect`: topic status, QoS 1, retained true, payload văn bản `offline`. Khi connect thành công: publish `online` retained, subscribe cmd/config QoS 1, publish cấu hình retained; khi thất bại chỉ log `mqtt.state()` (`src/main.cpp:276–282`). Kết quả publish/subscribe trong nhánh thành công không được kiểm tra (`src/main.cpp:278–280`).

Broker đi kèm repo nghe 1883, không cho anonymous và đọc `/mosquitto/config/passwd`; compose mở `1883:1883`, mount cấu hình/password và volume dữ liệu (`mosquitto.conf:1–7`; `docker compose.yml:3–11`). Việc broker này đang chạy hay mật khẩu khớp firmware: **không có trong mã**.

## 6. Luồng telemetry

Thứ tự: `loop -> ds.requestTemperatures -> [đủ 800 ms] sampleAndQueue -> ds.getTempCByIndex(0) -> dht.readHumidity -> readDoorOpen -> đọc GPS -> nowEpoch -> evalAlert -> controlTEC -> xQueueSend(readQ)`; phía mạng `netTask -> xQueueReceive(readQ) -> mqtt.connected && publishReading -> buildJson -> mqtt.publish` (`src/main.cpp:399–418,473–480,307–308,169–172`).

`buildJson` tạo các trường sau (`src/main.cpp:112–124`):

| Trường | Giá trị |
|---|---|
| `device_id` | `DEVICE_ID`, hiện `coldchain-01` (`src/config.h:4`) |
| `ts` | `Reading.ts` |
| `temp`, `hum` | null khi NaN; còn lại làm tròn hai chữ số bằng `r2` (`src/main.cpp:110`) |
| `door` | Số 1 hoặc 0 |
| `gps_fix` | Boolean |
| `lat`, `lon`, `speed` | Chỉ xuất hiện khi gpsFix true; speed làm tròn hai chữ số |
| `tec` | Giá trị trạng thái điều khiển 0/1 |
| `alert` | Chuỗi theo ALERT_NAME (`src/main.cpp:37`) |
| `buffered` | Chỉ thêm true khi buildJson được gọi với buffered=true |

Publish trực tiếp dùng buffer 320 byte, retain=false; README ghi PubSubClient chỉ publish QoS 0 (`src/main.cpp:169–172`; `readme.md:60`). Khi MQTT không connected hoặc `publishReading` trả false, `netTask` gọi `bufferToSD`; không retry trực tiếp Reading đó trong RAM (`src/main.cpp:307–310`). Khi readQ đầy, producer chỉ in cảnh báo, không ghi SD từ loop (`src/main.cpp:416`).

## 7. SD: ghi và đồng bộ

`BUF_FILE="/buffer.jsonl"`, giới hạn `200*1024*1024` byte, batch 10 (`src/config.h:35–37`). `bufferToSD()` chỉ chạy khi netTask đã lấy Reading nhưng không publish thành công; nếu `sdOk=false`, mở file lỗi, hoặc kích thước đang lớn hơn giới hạn thì trả về. Không có nơi lưu thay thế cho Reading trong các nhánh trả về này (`src/main.cpp:128–138,307–308`).

Hàm mở FILE_APPEND, tạo JSON buffered=true, ghi JSON và một ký tự newline, đóng rồi đặt `hasBacklog=true`. Kết quả `f.write` không được kiểm tra. Điều kiện giới hạn dùng `>` trước khi append, không kiểm tra kích thước sau append (`src/main.cpp:130–138`).

`flushSD` chỉ được netTask gọi ở nhánh nhận readQ hết thời gian 100 ms và MQTT connected. Hàm tự yêu cầu `sdOk && hasBacklog`; mở cùng BUF_FILE để đọc; mở lỗi thì xóa cờ backlog và đặt flushPos=0 trong RAM (`src/main.cpp:142–145,307–310`).

Trình tự đồng bộ: seek `flushPos`; khi còn dữ liệu, đã gửi ít hơn 10 bản ghi và MQTT connected thì lưu vị trí đầu dòng, đọc đến newline, trim, bỏ dòng rỗng; publish vào telemetry. Publish false thì seek lại đầu dòng và break; publish true thì tăng bộ đếm và gọi `mqtt.loop()`. Cuối lượt lưu vị trí hiện tại vào `flushPos`, tính `done=!f.available()`, đóng file (`src/main.cpp:146–159`).

**Lệnh xóa duy nhất:** `SD.remove(BUF_FILE)` ở `src/main.cpp:161`, nằm ngay trong `if(done)` dòng 160; `done` được gán bằng hết dữ liệu khả dụng ở dòng 158. Sau remove, luôn đặt `hasBacklog=false`, `flushPos=0` và log synced; không kiểm tra kết quả remove (`src/main.cpp:158–164`). Không có lệnh delete/remove khác trong mã đã đọc.

ACK xác nhận từ server cho telemetry/SD: **không có trong mã**. Căn cứ tiến dòng là kết quả `mqtt.publish`, không phải xác nhận backend đã lưu; `onMessage` chỉ xử lý cấu hình, không xử lý ACK đồng bộ (`src/main.cpp:153–164,207–225,279,440`). `flushPos` chỉ ở RAM; setup phát hiện file tồn tại nhưng không khôi phục vị trí đã gửi từ NVS (`src/main.cpp:63,70–84,452`).

### Sơ đồ mất mạng

```text
netTask -> ensureNetwork [main.cpp:297]
  -> nếu up: ensureMqtt [298]
  -> lấy alertQ [302]
       MQTT đứt -> lấy khỏi queue, không publish/không ghi SD [303]
  -> lấy một Reading trong tối đa 100 ms [307]
       MQTT đứt HOẶC publish false -> bufferToSD [308]
         -> SD không sẵn/file lỗi/quá giới hạn -> return [129–132]
         -> append JSON buffered:true + newline [134–138]
  -> vòng sau tiếp tục kiểm tra mạng/MQTT [296–299]
  -> mạng/MQTT trở lại, readQ không có dữ liệu sau thời gian chờ [309]
       -> flushSD -> publish từng dòng [310;142–155]
         -> publish false: quay lại đầu dòng, giữ file [153]
         -> hết file: SD.remove -> bỏ cờ backlog [158–164]
```

## 8. Cảnh báo

`evalAlert(r,now)` chạy mỗi lần lấy mẫu; `now` là snapshot millis trước khi sample, không phải epoch. Cờ cửa được theo dõi bằng static `doorSince`, reset khi cửa đóng (`src/main.cpp:321–325,399,413,469,480`). Mức đầu tiên khớp được chọn theo đúng thứ tự (`src/main.cpp:327–332`):

1. temp NaN: `sensor_fail`.
2. temp >= cfg.tempCritical: `temp_critical`.
3. temp > cfg.tempMax: `temp_high`.
4. temp < cfg.tempMin: `temp_low`.
5. Cửa mở liên tục, có doorSince và thời gian lớn hơn 60000 ms: `door_open`.
6. Còn lại `ok` (`src/main.cpp:327`; `src/config.h:28`).

Do chuỗi else-if, cảnh báo cửa không được chọn khi một điều kiện nhiệt độ phía trên khớp (`src/main.cpp:328–332`). Chỉ khi mức khác static `prev` mới tạo `AlertEvt{r.ts,lv,r.temp}` và gửi alertQ không chờ; prev cập nhật trước khi gửi, kết quả gửi không kiểm tra. Chuyển về `ok` cũng đi qua nhánh này (`src/main.cpp:323,344–347`).

netTask vét alertQ mỗi vòng; nếu MQTT đứt, sự kiện đã lấy ra không được publish, không đẩy lại queue, không ghi SD. Khi connected, `publishAlert` gửi JSON `device_id/ts/type` và `temp` nếu không NaN, retain=false; không kiểm tra kết quả publish (`src/main.cpp:175–183,302–304`).

Khi critical liên tục ít nhất 30000 ms và chưa gọi lần nào hoặc đã qua ít nhất 600000 ms từ lần trước, cập nhật lastCall và đặt `callRequest=true`; khi không critical thì reset critSince. netTask nhánh SIM xóa cờ rồi gọi số ALERT_PHONE, delay 25000 ms và hangup. Kết quả gọi không được kiểm tra; nhánh Wi-Fi không tiêu thụ cờ này (`src/main.cpp:334–342,287–291,313–315`; `src/config.h:29–32`).

## 9. Lệnh command

Topic subscribe là `coldchain/coldchain-01/cmd/config` với cấu hình định danh hiện tại; subscribe sau mỗi lần MQTT connect thành công, QoS 1. Callback `onMessage` được đăng ký ở setup và được phục vụ qua các lời gọi `mqtt.loop()` trong netTask/flushSD (`src/config.h:4`; `src/main.cpp:279,299,155,440,455`).

Callback không kiểm tra tham số topic. Parse JSON lỗi -> ACK `{ "ok":false,"reason":"bad_json" }`; còn lại copy cfg sang n và chỉ đọc `setpoint`, `temp_min`, `temp_max`, `temp_critical` khi `.is<float>()` trả true (`src/main.cpp:207–214`). Cách thư viện phân loại từng kiểu số JSON bên trong `.is<float>()`: **không có trong mã** thư viện của repo.

Điều kiện áp dụng: `tempMin < setpoint < tempMax < tempCritical`, `setpoint >= -40`, `tempCritical <= 60`. Sai -> ACK false/invalid_range; đúng -> gán cfg, saveConfig, publishConfig, ACK true/applied, log (`src/main.cpp:216–224`). Không có kiểm tra bắt buộc ít nhất một khóa cấu hình thay đổi; một JSON parse được và không có khóa được nhận vẫn đi tới kiểm tra cfg hiện tại (`src/main.cpp:210–223`).

`saveConfig` lưu bốn trường bằng Preferences, không kiểm tra kết quả ghi; `publishConfig` xuất bốn khóa cấu hình retained. `publishAck` xuất đúng hai khóa `ok` và `reason`, retain=false, không kiểm tra kết quả gửi (`src/main.cpp:78–84,186–203`).

Lệnh hỗ trợ ở mức ứng dụng: cập nhật bốn giá trị cấu hình trên. Command ID, ACK ID, phiên bản cấu hình, hạn lệnh, xác thực payload, chống xử lý lặp và lệnh relay thủ công: **không có trong mã** (`src/main.cpp:197–225`).

## 10. Điều khiển relay / TEC

`sampleAndQueue` gọi `controlTEC(r.temp)` sau evalAlert và ghi kết quả vào r.tec. Trong hàm có static on=false, lastSwitch=0, want khởi tạo theo on (`src/main.cpp:353–356,413–414`).

- Temp NaN -> muốn OFF; nếu đang ON thì được đổi ngay, không cần đủ thời gian tối thiểu (`src/main.cpp:358–359,367`).
- Temp hợp lệ: e=temp-cfg.setpoint; e>0.5 -> muốn ON; e<-0.5 -> muốn OFF; trong đoạn kể cả hai biên bằng ±0.5 thì giữ trạng thái (`src/main.cpp:361–364`; `src/config.h:48`).
- Chỉ đổi nếu want khác on và một trong ba điều kiện: NaN, lastSwitch==0, hoặc đã qua ít nhất 30000 ms. Khi đổi cập nhật on, lastSwitch, digitalWrite; trả về 1 nếu ON, 0 nếu OFF (`src/main.cpp:366–372`; `src/config.h:49`).
- Chân GPIO32, hiện relay active-low: ON LOW/OFF HIGH; setup ghi OFF trước pinMode OUTPUT (`src/config.h:40–47,57`; `src/main.cpp:431–432`).

Ngưỡng cảnh báo min/max/critical không được dùng trực tiếp trong controlTEC; hàm này chỉ đọc cfg.setpoint và hằng deadband/min-switch (`src/main.cpp:353–372`). Chế độ thủ công, hẹn giờ thủ công và điều khiển riêng quạt/TEC PWM: **không có trong mã** này.

## 11. Cảm biến

### DS18B20

OneWire GPIO4, DallasTemperature bọc oneWire; setup begin và tắt chờ conversion; loop request, chờ theo millis >=800 ms rồi lấy index 0 (`src/config.h:52`; `src/main.cpp:53–54,445–446,473–480,401`). Không có lời gọi đặt độ phân giải; comment ghi 12-bit cần khoảng 750 ms (`src/main.cpp:478`).

Giá trị bằng `DEVICE_DISCONNECTED_C`, nhỏ hơn -55 hoặc lớn hơn 125 được đổi thành NaN. Giá trị số của hằng `DEVICE_DISCONNECTED_C` (ví dụ -127) không được định nghĩa trong mã repo này; mã dùng tên hằng thư viện (`src/main.cpp:402`). Không có nhánh riêng kiểm tra 85°C (`src/main.cpp:401–402`). NaN dẫn tới sensor_fail, tắt TEC theo nhánh lỗi và JSON temp=null (`src/main.cpp:328,358–367,116`).

### DHT22

DHT22 trên GPIO27; chỉ đọc humidity bằng `dht.readHumidity()`, NaN giữ thành NaN và JSON null; không đọc nhiệt độ từ DHT, không kích hoạt sensor_fail theo humidity (`src/config.h:53`; `src/main.cpp:55,403–404,117,328`).

### GPS

UART2 RX16/TX17 9600 8N1; mỗi loop đọc hết byte available và truyền từng byte vào `gps.encode`. Khi lấy mẫu, fix được tính bằng `location.isValid() && location.age()<5000`; chỉ khi fix mới lấy lat/lng và speed.kmph. Kiểm tra validity/age riêng cho speed: **không có trong mã** (`src/main.cpp:57,444,467,406–410`; `src/config.h:60–61`). Không fix thì JSON bỏ lat/lon/speed (`src/main.cpp:120`).

### Cửa

Mã thực hiện phép đo kiểu siêu âm bằng TRIG/ECHO; tên model `HC-SR04` không có trong mã. Không có đọc reed/công tắc bằng GPIO33; README lại ghi reed switch GPIO33+GND và comment đầu main.cpp cũng ghi reed switch (`src/main.cpp:2,376–396`; `readme.md:18`).

GPIO13 TRIG, GPIO34 ECHO. Mỗi sample đo 3 lần: LOW 2 µs, HIGH 10 µs, LOW; `pulseIn(HIGH,25000)`; nếu có xung thì khoảng cách=us*0.0343/2, không có xung thì 999; delay 20 ms mỗi lần; lấy trung vị. State khởi tạo đóng; median>17 cm mở, median<13 cm đóng, từ 13 đến 17 kể cả biên thì giữ trạng thái. Hằng gốc DOOR_OPEN_CM=15 (`src/main.cpp:376–396,405`; `src/config.h:54–56`).

## 12. Thời gian và trạng thái

NTP chỉ khởi tạo ở nhánh Wi-Fi: lần đầu thấy WL_CONNECTED gọi `configTime(0,0,"pool.ntp.org","time.google.com")`, rồi đặt static ntp=true. Không chờ xác nhận NTP trước khi gửi mẫu; không có nhánh NTP tương ứng trong mã SIM (`src/main.cpp:228–265`).

`nowEpoch` đọc time(nullptr); chỉ chấp nhận >1700000000, còn lại trả 0. Telemetry lấy r.ts tại sample (`src/main.cpp:88–90,412`). Không có trường biểu diễn nguồn/độ tin cậy thời gian trong JSON (`src/main.cpp:112–124`).

loop cứ khi chênh lastTimeSync >30000 ms thì cập nhật mốc và gọi syncTimeFromGPS. Hàm không làm gì nếu epoch đã hợp lệ; nếu date/time valid và năm>=2024 thì điền tm, dùng mktime và settimeofday. Không kiểm tra tuổi date/time, kết quả mktime/settimeofday hoặc kiểm tra location fix trong hàm này. Mã có comment TZ mặc định UTC nhưng không đặt TZ tường minh (`src/main.cpp:93–106,470–471`).

| Trạng thái | Nơi cập nhật/đọc |
|---|---|
| cfg | loadConfig ghi; callback ghi; publish/save/evalAlert/controlTEC đọc (`src/main.cpp:70–84,186–224,329–331,361`) |
| sdOk | Khởi tạo false, setup gán kết quả SD.begin; buffer/flush đọc; không có khởi tạo lại SD trong loop/task (`src/main.cpp:61,129,143,450`) |
| hasBacklog | false ban đầu; setup kiểm tra file; ghi SD đặt true; mở file đọc lỗi hoặc đọc hết đặt false (`src/main.cpp:62,138,145,162,452`) |
| flushPos | 0 ban đầu; flush cập nhật vị trí hoặc reset khi mở lỗi/hết file (`src/main.cpp:63,145–163`) |
| callRequest | volatile false; evalAlert đặt true; netTask nhánh SIM đặt false trước gọi (`src/main.cpp:64,314,338`) |
| lastSample/convPending | Khởi tạo static; setup sửa mốc; loop thay đổi theo conversion (`src/main.cpp:422–423,462,473–480`) |
| doorSince/critSince/lastCall/prev | Static nội bộ evalAlert, cập nhật tại đo cửa, chọn mức, xét cuộc gọi và đổi mức (`src/main.cpp:322–347`) |
| on/lastSwitch | Static controlTEC, cập nhật khi đổi relay (`src/main.cpp:354–370`) |
| state cửa | Static readDoorOpen, cập nhật theo trung vị (`src/main.cpp:377,394–395`) |
| started/ntp/modemInit/lastTry | Static trong nhánh mạng và ensureMqtt (`src/main.cpp:230–271`) |

Biến toàn cục tên `online`, `sensor_ok`: **không có trong mã**. Trạng thái MQTT được hỏi qua `mqtt.connected()`; sensor lỗi thể hiện bằng NaN và enum cảnh báo; gpsFix là trường Reading, không phải cờ toàn cục độc lập (`src/main.cpp:39–46,269,299,402–406,483`).

## 13. Các điểm cần ghi nhận để lập kế hoạch sửa

Chỉ ghi nhận từ mã, chưa xác minh trên thiết bị:

| Vị trí | Mô tả |
|---|---|
| `src/main.cpp:210–220,329–331,361` | cfg được callback mạng ghi trong khi đường sample đọc; không có mutex hoặc snapshot đồng bộ cho bộ bốn trường. |
| `src/main.cpp:24–33,52,299,483` | MQTT/client chung được netTask dùng và loop gọi connected; không có khóa. Ở nhánh SIM có đường client bọc modem; chi tiết AT nội bộ thư viện không có trong mã repo. |
| `src/main.cpp:64,314,338` | callRequest được hai ngữ cảnh đọc/ghi, chỉ khai báo volatile; không có queue/khóa cho chuỗi kiểm tra rồi xóa cờ. |
| `src/main.cpp:242,289–291` | Chờ mạng với đối số 20000L và delay cuộc gọi 25000 ms nằm trong netTask; trong khoảng delay cuộc gọi, task không thực hiện các bước MQTT/queue/SD tiếp theo. |
| `src/main.cpp:235–243,276` | init/GPRS/connect gọi nối tiếp trong netTask; giới hạn thời gian nội bộ từng lời gọi không có trong mã ứng dụng. |
| `src/main.cpp:383–385,467,480` | Đo cửa chạy trong đường loop: ba pulseIn có timeout 25000 µs và ba delay 20 ms; trong lúc thực hiện, loop chưa quay lại đọc GPS. |
| `src/main.cpp:130–137,144–159` | Mở/ghi/đọc SD đồng bộ trong netTask; mã không đặt giới hạn thời gian cho I/O, readStringUntil hoặc NVS callback. |
| `src/main.cpp:416,347` | readQ đầy: chỉ log rồi mất mẫu khỏi luồng gửi; alertQ gửi thất bại không được kiểm tra, prev đã cập nhật trước đó. |
| `src/main.cpp:302–304,183` | Alert bị lấy bỏ khi MQTT đứt; publish alert thất bại không được xử lý. |
| `src/main.cpp:129–138` | Không SD/mở lỗi/quá dung lượng thì bỏ Reading; không kiểm tra số byte ghi trước khi đánh dấu backlog. |
| `src/main.cpp:153–164` | Tiến vị trí và xóa file theo publish/hết file, không có ACK server; kết quả SD.remove không được kiểm tra. |
| `src/main.cpp:63,452` | Vị trí flush chỉ ở RAM; khởi động lại đọc từ 0. README cũng ghi khả năng gửi trùng sau reset (`readme.md:59`). |
| `src/main.cpp:78–84,220–223` | Callback báo applied dù kết quả Preferences và publish không được kiểm tra. |
| `src/main.cpp:210–223` | Không yêu cầu khóa cấu hình hợp lệ nào thực sự xuất hiện/thay đổi trước khi save và ACK applied. |
| `src/main.cpp:459–463` | Không kiểm tra kết quả tạo queue/task; không lưu task handle. |
| `src/main.cpp:2,376–396`; `readme.md:18` | Mô tả reed switch khác với phép đo cửa TRIG/ECHO đang chạy trong mã. |

Không có bằng chứng đo thực tế về mất mẫu, thời lượng connect, tình trạng phần cứng hoặc chất lượng mạng trong mã; báo cáo không kết luận các hiện tượng đó đã xảy ra.
