# Thử Wi-Fi riêng — 2026-12-05

Chưa nạp firmware, chưa commit, không hoàn tất merge. Không sửa backend/Mosquitto. Chưa có kết quả thử phần cứng, kết nối Wi-Fi hoặc NTP thực tế.

## Sao lưu và xung đột

Bản sao trước sửa: `.bench-backups/before-conflict-fix-20261205-140353.zip`, gồm nguyên byte `src/config.h` và `src/main.cpp`. Đã đọc lại ZIP để kiểm tra. ZIP chứa cấu hình gốc, giữ riêng và không đưa lên Git.

`config.h`: khối xung đột chỉ khác TRIG 13/12 và khoảng trắng. Giữ GPIO12 theo dây thực tế được người dùng xác nhận. `main.cpp`: giữ HEAD (khối rỗng), bỏ log/return bổ sung. Đã so sánh với ZIP để xác nhận ngoài hai khối này không đổi byte nào.

Quét file tracked và untracked không bị Git ignore trên toàn repo: không còn marker merge. Bản gốc trong ZIP vẫn giữ nguyên marker; không tính ZIP sao lưu hay metadata/dependency bị ignore là mã nguồn hiện hành.

## Môi trường thử

`wifi-test` chỉ biên dịch `src/wifi_test.cpp`. `esp32dev` chỉ biên dịch `src/main.cpp`; vẫn là môi trường mặc định. Không đổi logic ứng dụng chính ngoài xử lý khối merge được duyệt.

Lệnh đầu tiên trong setup đặt latch GPIO32 HIGH, sau đó OUTPUT, trước Serial/Wi-Fi. Không có đường ghi LOW, controlTEC, MQTT, SD hoặc backlog trong mã thử. HIGH là mức OFF theo code active-low hiện tại, CHƯA được đo trên phần cứng. Firmware không bảo đảm mức chân trước setup; các thử ban đầu phải rút nguồn bơm.

Wi-Fi STA, auto-reconnect và yêu cầu reconnect mỗi 15 giây khi mất kết nối. Serial 115200 ghi trạng thái, IP/gateway/RSSI, reason_code từ sự kiện disconnect. NTP ghi thành công sau khi SDK xác nhận đồng bộ; sau 30 giây chưa đồng bộ sẽ báo và tiếp tục chờ. Không in SSID hay mật khẩu. Mất Internet có thể làm NTP thất bại dù LAN/Wi-Fi vẫn tốt.

Credential thử ở `include/wifi_secrets.h`, đã được Git ignore. Nếu chưa có file, đã sao chép kín giá trị hiện có từ config.h, không in giá trị. Có mẫu `include/wifi_secrets.h.example`. Các credential cũ của firmware chính trong config.h được giữ nguyên theo giới hạn chỉ sửa khối merge.

## Build

PlatformIO Core 6.2.0; platform espressif32 6.9.0; framework Arduino package 3.20017.241212+sha.dcc1105b, SDK headers ESP-IDF 4.4.7. Runtime IDF sẽ được in khi người dùng nạp/chạy sau này.

| Môi trường | Kết quả | Flash dùng | RAM dùng | firmware.bin |
| --- | --- | --- | --- | --- |
| wifi-test | SUCCESS | 741465 byte / 1310720 | 45912 byte / 327680 | 748048 byte |
| esp32dev | SUCCESS | 816213 byte / 1310720 | 45832 byte / 327680 | 822784 byte |

Build ban đầu trong sandbox bị chặn ghi PlatformIO cache ngoài workspace; đã chạy build với quyền cho phép ghi cache. Khi bắt đầu build riêng có cảnh báo không xóa được project.checksum/thư mục build; bản Wi-Fi vẫn biên dịch, link, tạo binary và trả SUCCESS. Lệnh cuối `pio run -d smart-cold-chain-main -e wifi-test -e esp32dev` hoàn thành cả hai môi trường, exit code 0, tổng 438.585 giây (gồm tải thư viện). Môi trường chính có cảnh báo trong OneWire 2.3.8 về extra tokens ở #undef; không sửa thư viện. `git diff --check` hoàn thành không báo lỗi whitespace.

## File thay đổi

- Sửa `.gitignore`, `platformio.ini`, và đúng hai khối merge của `src/config.h`, `src/main.cpp`.
- Thêm `src/wifi_test.cpp`, `include/wifi_secrets.h.example`.
- Tạo cục bộ `include/wifi_secrets.h` và ZIP sao lưu (đều ignored).
- Thêm kế hoạch `docs/superpowers/plans/2026-12-05-wifi-test.md`, báo cáo này và `docs/wifi-test.diff` (diff mã/config, gồm file mới, không chứa credential cục bộ).
- `graphify update .` đã cập nhật graphify-out và tạo bản sao graph ngày 2026-12-05 theo quy định repo. Có cảnh báo thiếu tree_sitter_sql; không cài thêm hay sửa SQL/backend.
- `docs/hardware-bench-report.md` đã có từ lượt trước, chưa sửa trong lượt này; thông tin marker trong đó là ghi nhận lịch sử trước xử lý.

## Lệnh để người dùng chạy sau — chưa thực thi nạp

Từ `D:\DoAnTotNghiep\smart-cold-chain-main`:

```powershell
pio run -e wifi-test -t upload --upload-port COM7
pio device monitor -e wifi-test --port COM7 --baud 115200
```

Trước nạp: rút nguồn bơm, xác minh mức OFF bằng tiếp điểm/GPIO trong bench. Sau nạp: kiểm tra log kết nối, IP cùng LAN và gateway hợp lệ, RSSI, NTP; tắt/bật AP để ghi reason_code và xác nhận tự nối lại. Theo dõi GPIO32/tiếp điểm xuyên suốt boot, reconnect và reset. Nếu relay kích hoạt ngoài ý muốn thì dừng, không cấp nguồn bơm. Chưa được coi những phép thử này là đã đạt chỉ vì build thành công.
