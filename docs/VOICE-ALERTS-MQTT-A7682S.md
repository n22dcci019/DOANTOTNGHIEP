# Cảnh báo CT-001 qua ứng dụng và SIM Viettel

Quyết định ngày 14/12/2026. Tài xế nhận thông báo trong ứng dụng. Chỉ điều phối nhận cuộc gọi từ SIM Viettel trên A7682S. Backend gửi lệnh MQTT tới ESP32.

## Lịch xử lý

T0 là thời điểm server tạo đợt cảnh báo trong `outbox_events.created_at`. Trước đó, `AlertEngine` cần 120 giây vi phạm liên tục với nhiệt độ hoặc cửa, hoặc hơn 300 giây thiếu mẫu mới với `connection_lost`. Trường `alerts.opened_at` ghi thời điểm bắt đầu vi phạm. Worker quét cảm biến mỗi 15 giây và kiểm tra lịch mỗi giây.

| Sự kiện | Nhiệt lệch biên từ 2°C | Nhiệt lệch dưới 2°C, mở cửa, mất tín hiệu |
| --- | --- | --- |
| Báo cho tài xế của chuyến và điều phối trong ứng dụng | T0 | T0 |
| Nhắc riêng tài xế trong ứng dụng | T0 + 2 phút | T0 + 3 phút |
| Gọi điều phối nếu vẫn cần xử lý | T0 + 4 phút | T0 + 5 phút |

- Nếu nhiệt độ chuyển sang mức nghiêm trọng trong khi chờ nhắc, mốc nhắc được rút về T0 + 2 phút. Sau khi ghi lời nhắc, hệ thống chờ đủ 120 giây. Khi worker bị gián đoạn tới tận hạn gọi mà chưa nhắc, lịch hết hạn.
- Tài xế hoặc điều phối bấm **Xác nhận đã nhận**, điều phối xử lý xong, cảm biến được engine ghi nhận phục hồi hoặc chuyến kết thúc đều dừng lịch. Nút ẩn chỉ đánh dấu thông báo đã đọc. Nếu đã gửi lệnh gọi, worker gửi lệnh hủy trong cửa sổ theo dõi 90 giây.
- Mỗi đợt có một `call_id`. Khi cấp lượt gọi đầu tiên, PostgreSQL ghi `reserved_at` và chặn lượt mới cùng `alert_id` cho điều phối trong 600 giây, kể cả khi cùng cảnh báo tái phát. Hết 600 giây chỉ gỡ chặn. Hệ thống không hẹn gọi định kỳ. Các cảnh báo khác có lịch riêng.

## Dữ liệu và quyền truy cập

- Luồng này áp dụng khi CT-001 đang hoạt động, `is_simulated=false` và chuyến ở trạng thái `in_transit`. Chuyến mô phỏng bị loại khỏi lịch. Cảm biến cần gửi mẫu trực tiếp đúng phiên chuyến, có giờ hợp lệ. Engine bỏ qua dữ liệu đồng bộ bù.
- Worker dùng bảng `notifications` và `outbox_events` hiện có với topic nội bộ `alerts.dispatch`. Một đợt mới được lập lịch trong cùng giao dịch mở hoặc tái phát cảnh báo. Cảnh báo đã mở từ trước khi có worker này không tự tạo lệnh gọi hồi tố.
- Ứng dụng đọc `GET /api/v1/notifications/active-alerts` theo tài khoản, chuyến và phiên bản cảnh báo. Khi ứng dụng mở và có mạng, Realtime báo thay đổi, ứng dụng cũng đọc lại mỗi 10 giây và khi trở lại cửa sổ. Thông báo hiện trong ứng dụng. Push hệ điều hành khi ứng dụng đã đóng chưa được tích hợp.
- Để xác nhận, ứng dụng dùng `POST /api/v1/alerts/:id/acknowledge` kèm `version`. Thao tác ẩn dùng `POST /api/v1/notifications/:id/read`.

## Lệnh và cuộc gọi

1. Cấu hình trên máy build nằm ở `smart-cold-chain-main/include/dispatch_phone.h`, khóa `CT001_DISPATCH_PHONE` theo dạng E.164. Tệp này được Git bỏ qua. Máy build mới cần sao chép `dispatch_phone.h.example` và điền số điều phối trước khi biên dịch `ct001-live`. Số đích chỉ nằm trong cấu hình cục bộ và firmware.
2. Worker kiểm tra lại đợt cảnh báo, chuyến và trạng thái thiết bị trước khi gửi `start_voice_call` tới `devices/CT-001/commands` qua TLS, QoS 1, retain tắt. Payload có `schema_version`, `device_code`, `type`, `alert_id`, `call_id`, `target_role=dispatcher`, `issued_at` và `expires_at`. Lệnh có hạn 30 giây. Nếu thiếu PUBACK, worker thử tối đa ba lượt, dùng lại mã và hạn ban đầu.
3. ESP32 chỉ gọi số điều phối đã biên dịch. Thiết bị lưu mã trong NVS để tránh gọi trùng sau khi nhận lại lệnh hoặc khởi động lại. Lệnh `cancel_voice_call` dùng cùng mã. Khi có cuộc gọi khác, modem bận và bỏ qua lệnh mới. Giới hạn đổ chuông 25 giây, tổng thời gian tối đa 60 giây tính từ lúc quay số.
4. Thiết bị gửi trạng thái `voice_call_status` qua `devices/CT-001/events` và lưu trạng thái gần nhất đến khi nhận `sync-acks`. Tra `device_events.payload.payload.call_id` và `state` để đối chiếu. PUBACK xác nhận broker đã nhận lệnh. Việc nghe máy vẫn cần xác nhận riêng trong ứng dụng để dừng cảnh báo.
5. Nếu thiết bị ngoại tuyến khi đến hạn, worker ghi `blocked_offline` và bỏ lượt gọi. Khi mất nguồn hoặc đứt MQTT, lệnh bắt đầu và hủy đều có thể không tới thiết bị. Mất mẫu cảm biến trong khi MQTT vẫn kết nối thì vẫn có thể gọi.

## Nghiệm thu trên xe

- Kiểm tra CT-001 đã nạp đúng firmware, SIM thực hiện được cuộc gọi thoại, đồng hồ đồng bộ, trạng thái online và mẫu đo được gắn với chuyến đang chạy. Kiểm tra backend có ingest, API và worker cùng kết nối đúng cơ sở dữ liệu và broker.
- Đối chiếu thời gian mở, nhắc và gọi trên một cảnh báo thật. Xác nhận tài xế nhận được lời nhắc, chỉ số điều phối đổ chuông và có trạng thái thiết bị ứng với `call_id`. Kiểm tra một đợt đã xác nhận trước hạn và một đợt phục hồi.
- Kiểm tra thiết bị ngoại tuyến, lệnh quá hạn, nhận trùng và hủy khi đang đổ chuông. Xác minh kết quả bằng điện thoại nhận và sự kiện thiết bị.
