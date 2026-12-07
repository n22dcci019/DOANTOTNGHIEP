# Kiểm thử siêu âm và relay offline — 2026-12-05

Trạng thái: CHƯA thực hiện trên phần cứng. Không có số liệu thực nghiệm để kết luận đạt. Không sửa backend, không commit.

## Ghi nhận trước khi làm

- Cấu hình `platformio.ini`: espressif32@6.9.0, board esp32dev, framework arduino. Không phải cấu hình ESP-IDF thuần.
- PlatformIO Core được kiểm tra: 6.2.0; Python 3.14.3.
- Package framework đã cài: framework-arduinoespressif32 3.20017.241212+sha.dcc1105b. Header SDK đi kèm ghi ESP-IDF 4.4.7. Chưa xác nhận phiên bản thực tế trên bo qua log runtime.
- Kích thước firmware: chưa xác định; không tìm thấy thư mục `.pio`/firmware.bin trong dự án. Chưa build trong lượt kiểm tra này.
- Không tìm thấy cổng COM qua System.IO.Ports.SerialPort.GetPortNames().
- Chia áp ECHO: chưa xác nhận có/không. R từ ECHO đến GPIO34: chưa biết; R từ GPIO34 xuống GND: chưa biết.
- Relay GPIO32: mức bật thực tế chưa xác nhận. Macro active-low trong code không phải bằng chứng phần cứng.
- TRIG: config còn marker merge với hai lựa chọn GPIO13/GPIO12; cần xác nhận dây thực tế.
- Người dùng cho biết HC-SR04 đã lắp và relay đã bật/tắt bơm thành công; chưa có log hoặc số lần kiểm tra theo S1–S7.

## Phát hiện từ kiểm tra tĩnh

- `src/config.h` và `src/main.cpp` còn marker merge, dù Git không còn ghi nhận unmerged entries. Chưa sửa các marker.
- `readDoorOpen()` đổi timeout thành 999 cm, có thể dẫn đến OPEN: không đáp ứng yêu cầu biểu diễn không xác định của S5.
- Một lượt `readDoorOpen()` gồm ba pulseIn(timeout 25000 us) và ba delay(20 ms): ngân sách chờ danh nghĩa khoảng 135 ms cộng overhead. Đây không phải thời gian đo thực tế S4.
- Ngưỡng hiện tại trong code: mở >17 cm, đóng <13 cm, giữ trạng thái ở giữa. Chưa hiệu chuẩn theo cách lắp hiện tại; không coi là ngưỡng đề xuất đã xác nhận.
- Lệnh đọc thông tin PlatformIO gặp lỗi ghi cache ngoài workspace và lỗi encoding cp1252 khi liệt kê package. Không kết luận đây là lỗi build firmware.

## Kết quả S1–S7

| Mục | Trạng thái và dữ liệu cần ghi |
| --- | --- |
| S1 | Chưa thử. Ghi số lần cấp nguồn, quan sát bơm từ lúc cấp nguồn đến khi firmware sẵn sàng. Nếu bật dù chỉ một lần: DỪNG, không chạy S2–S7. |
| S2 | Chưa thử. Với từng vị trí đo bằng thước: ghi 3 giá trị cm, trung vị, sai số trung vị trừ khoảng cách thước. Không thay timeout bằng một khoảng cách giả. |
| S3 | Chưa thử. Chọn hai ngưỡng sau S2; thử vượt ngưỡng mở, trở về vùng giữa, vượt ngưỡng đóng, trở lại vùng giữa. Ghi trạng thái trước/sau để chứng minh giữ trạng thái từ cả hai phía. |
| S4 | Chưa thử. Ghi thời gian từng phép đo và toàn bộ lượt đọc/cập nhật cửa, gồm cả đường timeout. Báo mọi lượt >100 ms. Không tự chuyển sang ngắt. |
| S5 | Chưa thử. Thu đủ 50 lần đọc khi không echo; ghi số timeout/50 và số lần báo UNKNOWN/OPEN. Chưa có tỷ lệ thực tế. |
| S6 | Chưa thử. Bench không tải lớn, 10 chu kỳ ON–OFF–ON, cách mỗi chuyển trạng thái 2 giây. Ghi mức GPIO yêu cầu và quan sát LED/relay ở mỗi bước; log GPIO không tự chứng minh tiếp điểm đã đổi trạng thái. Kết thúc OFF. |
| S7 | Chưa thử. Khi bơm đang bật, rút nguồn và ghi rõ nguồn nào bị rút (MCU/relay/bơm), nguồn nào còn cấp; quan sát bơm. Trường hợp firmware treo chưa thử, không suy ra từ mất nguồn. |

### Bảng S2 chờ số liệu thật

| Thước (cm) | Lần 1 | Lần 2 | Lần 3 | Trung vị (cm) | Sai số (cm) |
| --- | --- | --- | --- | --- | --- |
| 5 | — | — | — | — | — |
| 10 | — | — | — | — | — |
| 15 | — | — | — | — | — |
| 20 | — | — | — | — | — |
| 30 | — | — | — | — | — |

Ngưỡng đề xuất cho cách lắp hiện tại: chưa đủ số liệu để đề xuất. Mức logic relay thực tế: chưa biết.

## Thiết kế đề xuất để duyệt trước khi viết firmware

Tạo target bench riêng, không liên kết main ứng dụng hay các thư viện mạng/TEC. Giữ nền Arduino đang có để tránh chuyển nền tảng trong cùng đợt thử; ghi ESP-IDF runtime và kích thước binary sau build. Nếu bắt buộc ESP-IDF thuần thì cần xác nhận trước khi triển khai.

Relay luôn yêu cầu OFF lúc khởi tạo; không tự chạy chu kỳ khi boot. Chỉ cho chạy S2–S7 sau khi người vận hành xác nhận S1 đạt. Phần mềm không chứng minh được mức chân trước khi khởi động; việc đó cần quan sát thật và xác nhận đấu dây.

Đo siêu âm theo polling có timeout, không dùng ngắt. Ghi raw echo, khoảng cách hoặc UNKNOWN, thời gian mỗi phép đo và cả lượt cập nhật. Thu ba phép đo theo lịch để tính trung vị, tách thời gian nghỉ khỏi thời gian chặn nhưng vẫn báo tổng độ trễ. Lượt có timeout không được gán OPEN; xuất UNKNOWN và giữ riêng lịch sử trạng thái hợp lệ cho hysteresis. Ngưỡng phải cấu hình theo S2, không mặc định là đã hiệu chuẩn.

S6 chạy theo lệnh bench riêng sau xác nhận mức GPIO bật thật, ghi 10 chu kỳ với mốc thời gian và kết thúc OFF. Không thêm Wi-Fi, MQTT, TLS, server, logic 45 giây, chế độ thủ công sản phẩm hay TEC. Bổ sung thiết kế watchdog và thử treo có kiểm soát theo S7 bên dưới; chưa triển khai firmware hay thực hiện thử nghiệm.

Phương án sửa trực tiếp main sẽ kéo theo ứng dụng mạng/TEC, không phù hợp phạm vi; chuyển sang ESP-IDF thuần làm tăng phạm vi khi chưa rõ yêu cầu nền tảng. Target bench riêng là phương án đề xuất, chưa được người dùng duyệt.

## Danh sách marker merge — chưa chọn phía

Quét cây dự án (kể cả file ẩn, loại trừ .git và .pio) tìm được hai khối trong hai file nguồn. Nhãn phía còn lại ở cả hai khối là `186107030cd536af9faf4bfb0409ecda9e0a468a`.

| File và dòng marker | HEAD | Phía còn lại | Khác biệt cần quyết định |
| --- | --- | --- | --- |
| src/config.h:54–58 | `#define PIN_DOOR_TRIG  13` | `#define PIN_DOOR_TRIG  12` | Khác GPIO phát TRIG; cần đối chiếu dây thật, chưa chọn 13 hay 12. ECHO chung là GPIO34. |
| src/main.cpp:411–416 | Khối rỗng | Thêm dòng trống, `Serial.printf("[DOOR] %.1f cm -> %s\n", med, state ? "OPEN" : "CLOSED");` rồi `return state;` | Phía còn lại muốn thêm log và return lặp. Ngay trước marker đã có `return state;`, nên đoạn thêm không chạy tới nếu chỉ xóa marker và giữ nguyên thứ tự. Chưa chọn, di chuyển hay xóa đoạn nào. |

Các marker còn nguyên. Không tự phân giải xung đột. Những dấu phân cách trong báo cáo này không phải marker merge nguồn.

## Quy tắc bench bổ sung (chờ duyệt)

1. Mọi phép thử relay đầu tiên, gồm khởi động, xác định polarity, chu kỳ S6, reset/watchdog và mất nguồn, đều NGẮT NGUỒN BƠM bằng phần cứng. Đèn module/log GPIO chỉ là bằng chứng phụ; kiểm tra tiếp điểm bằng đồng hồ thông mạch trên tiếp điểm không mang điện hoặc tải chỉ thị điện áp thấp riêng. Không đo thông mạch trên mạch đang mang điện.
2. Chỉ chuyển sang xác nhận có bơm sau khi các thử không cấp nguồn bơm đạt, mức ON/OFF và cách cấp nguồn/tiếp điểm đã ghi rõ. S1 với bơm thật phải đạt trước S2–S7 có bơm. Một lần kích hoạt ngoài ý muốn ở bất kỳ bước nào: ngắt nguồn bơm và dừng toàn bộ thử phần cứng, báo kết quả.
3. Trước khi cấp nguồn: xác nhận chia áp ECHO, điện trở thực tế, TRIG, mức relay và sơ đồ nguồn. Chưa rõ các mục này thì không nạp/chạy thử. Không suy polarity từ macro đang có.
4. Trạng thái công bố gồm OPEN, CLOSED, UNKNOWN. Khởi động là UNKNOWN. Mỗi timeout xuất UNKNOWN kèm lý do và thời gian; không đổi thành 999 cm, không đưa timeout vào trung vị như khoảng cách hợp lệ. Đề xuất một bộ ba chỉ có trung vị khi cả ba phép đo hợp lệ; nếu thiếu mẫu thì bộ ba là UNKNOWN. Giữ riêng trạng thái hợp lệ gần nhất làm lịch sử hysteresis, không xuất lịch sử đó như kết quả đo mới. Nếu chưa có lịch sử và đo nằm vùng giữa thì vẫn UNKNOWN; chỉ xác lập OPEN/CLOSED khi vượt ngưỡng tương ứng.
5. Watchdog: đề xuất timeout 2 giây cho task bench, cần đối chiếu SDK và duyệt trước triển khai. Chỉ feed sau khi task hoàn thành vòng làm việc hợp lệ; không feed từ timer/task khác để che việc task bench treo. Đo timeout thực tế, ghi reset reason; sau reset yêu cầu OFF và không tự tiếp tục chu kỳ. Đây là watchdog phục hồi, không bảo đảm tiếp điểm mở ngay khi CPU treo. Muốn cam kết bơm tắt khi treo cần xác định thời gian an toàn chấp nhận được và có thể cần mạch ngắt độc lập; chưa tự bổ sung phần cứng.
6. Thử treo được thiết kế riêng cho bench sau khi được duyệt firmware: chủ động làm task được watchdog giám sát không tiến triển/không feed, trong khi relay đang ON. Không gọi OFF trước khi tạo treo vì sẽ che lỗi. Chưa thử kiểu khóa ngắt/toàn chip; một kiểu treo task không chứng minh mọi dạng lỗi CPU đều an toàn.

## Quy trình S1–S7: cách đo, tiêu chí đạt và điều kiện dừng

Tất cả kết quả hiện là CHƯA THỬ. Mỗi lượt ghi thời điểm, bản firmware/hash và kích thước, ESP-IDF runtime, sơ đồ đấu dây/nguồn, dữ liệu thô, quan sát và kết luận. Không đánh dấu đạt nếu thiếu quan sát vật lý cần thiết.

### S1 — OFF từ lúc cấp nguồn

- Cách đo: đầu tiên rút nguồn bơm, theo dõi tiếp điểm và GPIO32 xuyên suốt cấp nguồn/reset đến khi bench sẵn sàng; dùng thiết bị ghi đủ nhanh để thấy xung ngắn (logic analyzer/scope nếu có). Đề xuất 10 lần cấp nguồn, ghi từng lần. Chỉ sau khi thử khô đạt mới lặp 10 lần với bơm được cấp nguồn, quan sát/ghi hình bơm từ trước thời điểm bật nguồn. Ghi thứ tự cấp nguồn MCU/relay/bơm; thử các thứ tự thực tế có thể xảy ra.
- Đạt: tiếp điểm không đóng ngoài ý muốn trong mọi lần thử và bơm luôn tắt ở giai đoạn khởi động. Nếu chỉ nhìn LED/video không đủ phát hiện xung ngắn thì ghi giới hạn, không khẳng định không có glitch.
- Dừng: bất kỳ lần nào tiếp điểm kích hoạt hoặc bơm chạy lúc boot thì ngắt nguồn bơm, DỪNG, báo; không tiếp tục S2–S7. Thiếu phương tiện quan sát thì để chưa xác nhận.

### S2 — Hiệu chuẩn khoảng cách thật

- Cách đo: giữ bơm ngắt nguồn. Dùng vật phẳng, đo từ mặt tham chiếu của cảm biến đến vật bằng thước; cố định hướng, ghi vị trí lắp. Tại 5, 10, 15, 20, 30 cm lấy 3 phép đo hợp lệ liên tiếp, ghi cả timeout nếu có, không âm thầm bỏ mẫu rồi chọn kết quả đẹp. Tính trung vị ba số và sai số có dấu = trung vị − số thước, thêm trị tuyệt đối sai số. Bộ ba có timeout ghi UNKNOWN, giữ nguyên dữ liệu thô.
- Đạt: đủ 5 vị trí với dữ liệu thật và trung vị hợp lệ; mức sai số cho phép phải được chốt trước khi kết luận độ chính xác đạt. Chưa có dung sai được duyệt, nên hiện chỉ đánh giá đã thu đủ dữ liệu, không kết luận cảm biến đủ chính xác. Phân bố sai số phải hỗ trợ việc chọn hai ngưỡng ở S3.
- Dừng: đấu dây/ECHO chưa xác nhận, cảm biến bất thường, hoặc sai số/timeout khiến không phân biệt được hai vị trí cửa dự kiến thì dừng chốt ngưỡng; ghi lỗi, không tự suy ngưỡng.

### S3 — Hysteresis cửa

- Cách đo: bơm ngắt nguồn. Từ S2 và khoảng cách cửa thực tế, chọn T_close < T_open, ghi rõ cho cách lắp hiện tại. Đi từ vùng đóng (<T_close) qua vùng giữa đến vùng mở (>T_open), rồi đi ngược lại. Giữ ở vùng giữa ít nhất 10 lượt cập nhật từ mỗi phía; thử đúng tại hai ngưỡng. Ghi khoảng cách, trạng thái cũ/mới và tính hợp lệ. Đề xuất chỉ đổi khi d>T_open hoặc d<T_close; bằng ngưỡng thì giữ lịch sử. Thử thêm boot ngay trong vùng giữa và mất echo.
- Đạt: trạng thái chỉ đổi khi vượt ngưỡng tương ứng; giữ CLOSED/OPEN trong vùng giữa theo lịch sử hợp lệ, không rung trạng thái; boot chưa có lịch sử trong vùng giữa là UNKNOWN; timeout luôn UNKNOWN. Không dùng ngưỡng 13/17 cm trong code như số đã hiệu chuẩn.
- Dừng: trạng thái đổi trong vùng giữa, timeout thành OPEN/CLOSED hoặc ngưỡng không tách được nhiễu thực đo; ghi lỗi và dừng xác nhận S3.

### S4 — Thời gian đọc

- Cách đo: bơm ngắt nguồn. Đánh dấu thời gian bằng bộ đếm microsecond trước/sau từng thao tác đọc và cả lời gọi cập nhật cửa; ghi cả thời gian nghỉ, tổng thời gian để có bộ ba và thời gian chặn liên tục. Thử ở cả 5 khoảng cách, vật ngoài vùng đo và không echo; dùng 50 lượt S5 bổ sung đường timeout. Có thể đối chiếu xung đánh dấu bằng logic analyzer. Không tính thời gian in serial vào phép đo đọc; báo riêng nếu nó làm vòng chạy chậm.
- Đạt: mọi lời gọi đọc/cập nhật đồng bộ được đo đều không chặn quá 100 ms. Nếu lấy ba mẫu theo lịch, báo riêng độ trễ từ mẫu đầu đến kết quả; không dùng việc tách lời gọi để che tổng độ trễ.
- Dừng: có lượt >100 ms thì ghi giá trị, tình huống và đánh dấu S4 không đạt, dừng xác nhận bước này. Không tự chuyển sang ngắt. Không sửa để che số đo.

### S5 — Không có echo phải UNKNOWN

- Cách đo: bơm ngắt nguồn; hướng cảm biến vào không gian không có vật phản xạ trong tầm đo, không rút dây khi đang cấp nguồn. Thu đúng 50 lần đọc đơn, đánh số 1–50, ghi echo_us/timeout, thời gian, trạng thái công bố. Đếm timeout/50, UNKNOWN do timeout/50 và OPEN do timeout/50; nếu có echo thật thì ghi khoảng cách và không coi lần đó là timeout. Kiểm tra cả trạng thái công bố theo bộ ba nếu có lọc.
- Đạt: mọi lần timeout đều có khoảng cách không xác định và trạng thái UNKNOWN; OPEN do timeout = 0. Nếu không tạo được timeout nào thì chưa kiểm chứng được hành vi này dù đã đủ 50 lần đọc.
- Dừng: một timeout bị đổi thành khoảng cách giả hoặc OPEN/CLOSED thì đánh dấu lỗi, dừng xác nhận S5; giữ các log đã thu, không bù dữ liệu giả cho đủ 50.

### S6 — Chu kỳ relay không tải bơm

- Cách đo: NGẮT NGUỒN BƠM trong toàn bộ S6. Xác định ON/OFF thực bằng GPIO32 và tiếp điểm/đèn bench. Chạy 10 chu kỳ ON → đợi 2 s → OFF → đợi 2 s → ON; ghi thời điểm mỗi chuyển trạng thái, mức chân và quan sát. Giữa các chu kỳ đưa về OFF sau 2 s và đợi 2 s rồi mới bắt đầu chu kỳ kế tiếp, để mỗi trạng thái ghi nhận là một chuyển thực. Cuối cùng OFF. Không áp dụng logic 45 giây.
- Đạt: đủ 10 chu kỳ, đúng toàn bộ trạng thái vật lý và thứ tự, khoảng cách chuyển trạng thái thực tế 2 giây theo log (ghi sai lệch; dung sai timing cần chốt nếu đánh giá định lượng). Kết thúc tiếp điểm OFF. Log phần mềm đơn độc chưa đủ xác nhận relay.
- Dừng: sai polarity, tiếp điểm không đổi/kẹt, bật ngoài lệnh, reset ngoài dự kiến hoặc nguồn bất thường; ngắt nguồn relay, ghi chu kỳ/bước lỗi. Không nối bơm để thử tiếp.

### S7 — Mất nguồn và firmware treo (hai phép thử độc lập)

- Cách đo mất nguồn: thử khô trước, bơm ngắt nguồn, relay ON; lần lượt cắt nguồn MCU riêng khi relay còn nguồn, rồi cắt nguồn điều khiển/relay theo sơ đồ thực tế. Ghi các nguồn còn cấp và trạng thái tiếp điểm. Sau thử khô đạt và S1 đạt mới lặp với bơm, có cách ngắt nguồn bơm ngay. Ghi thời điểm mất nguồn và thời điểm bơm/tiếp điểm tắt. Cắt cả nguồn bơm chỉ xác nhận tình huống đó, không chứng minh an toàn khi riêng MCU mất nguồn.
- Cách đo treo: thử khô trước, relay ON, kích hoạt tình huống task treo được duyệt; ghi mốc bắt đầu treo bằng tín hiệu ngoài/log đánh dấu trước treo, thời gian tiếp điểm mở, thời gian watchdog reset, reset reason và trạng thái sau boot. Sau reset không tự bật lại. Chỉ lặp có bơm khi thử khô đạt và giới hạn thời gian an toàn đã được chốt. Chưa có firmware hoặc cơ chế inject lỗi nên hiện chưa thể làm.
- Đạt mất nguồn: bơm tắt trong từng cấu hình nguồn được yêu cầu, không tự chạy lại sau khôi phục nguồn. Ghi độ trễ thực và phạm vi nguồn đã thử.
- Đạt khi treo: bơm/tiếp điểm tắt theo giới hạn an toàn được duyệt, reset về OFF, không tái kích hoạt. Watchdog reset sau 2 s trong khi tiếp điểm vẫn ON trước reset không đủ chứng minh yêu cầu tắt ngay khi treo. Hiện chưa có giới hạn độ trễ được duyệt nên không được kết luận an toàn khi treo chỉ vì watchdog reset thành công.
- Dừng: relay giữ ON sau mất nguồn MCU, không reset theo watchdog, bơm không tắt, tự bật lại hoặc vượt giới hạn an toàn thì ngắt nguồn bơm ngay, ghi không đạt/chưa đạt và không lặp có tải. Không tự thay đổi watchdog, thêm mạch ngắt hoặc coi mất nguồn toàn bộ là kết quả thay thế cho thử treo.

## Các mục còn cần xác nhận

- Duyệt thiết kế trước khi viết firmware; nền Arduino hiện có hay ESP-IDF thuần.
- TRIG thực nối GPIO12 hay GPIO13; mức relay thực tế; điện trở chia áp ECHO; sơ đồ nguồn và tiếp điểm.
- Dung sai sai số khoảng cách, dung sai khoảng 2 giây và thời gian tối đa cho phép từ treo đến bơm tắt.
- Phương tiện ghi trạng thái lúc cấp nguồn và thời điểm relay nhả; khả năng thử cắt riêng nguồn MCU.
- S1–S7 vẫn chưa có số liệu thật. Không build, không nạp, không chạy relay, không tạo treo trong lượt cập nhật tài liệu này.
