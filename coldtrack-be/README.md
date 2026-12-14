# ColdTrack Backend

## Bước 3.1 — MQTT ingest và sync-ack sau commit

Migration duy nhất: `20261129084532_device_connection_state.sql`, migration thứ
13. Chỉ thêm connection_state (nullable, online/offline), connection_id và
connection_boot_id vào device_latest_state. Không sửa cột cũ, trigger, RLS, ACL,
Auth hay 12 migration trước. Chỉ service role ghi bảng này như quyền hiện có.

Chạy process riêng bằng `docker compose up -d --build ingest`, dùng TLS/CA và
SERVICE_USER/SERVICE_PASSWORD trong `secrets/services/svc-ingest.env`. Ingest chỉ
subscribe devices/+/telemetry, events, status, command-acks. Device_code trong
payload phải khớp topic và tồn tại trong DB. JSON/schema sai bị bỏ qua, log topic,
lý do/tên trường, không log mật khẩu hoặc toàn bộ payload và không gửi sync-ack.

Telemetry theo đầy đủ envelope BE-0 4.3, schema_version=1; UUID, integer không
âm/an toàn JavaScript, enum, boolean, tọa độ và quan hệ clock/mode được kiểm tra.
Các giá trị cảm biến có thể null khi lỗi. Nhiệt ngoài [-30,10] vẫn lưu với
out_of_range=true; không dùng ngưỡng điều khiển để loại mẫu. Giữ giờ thiết bị
chính xác; time_source=unknown bắt buộc time_quality=unknown và chuẩn hóa
measured_at_device=null, không thay bằng giờ server. received_at dùng giờ DB.
Trip_id/session_id để null, không so sequence để loại mẫu. Unique
(device_id,boot_id,sequence_no) vẫn chặn trùng cứng; vi phạm rollback, không ACK.

Events nhận schema_version/device_code, event_id (hoặc message_id), type không
rỗng, measured_at nullable (mặc định null) và payload object. Event_id ưu tiên
khi có cả hai ID. Lưu nguyên envelope đã validate vào device_events.payload.
Command ACK nhận schema_version/device_code/ack_id/command_id/result, reason và
retry_after_seconds nullable; rejected cần reason không rỗng. Result chỉ
applied/rejected/failed. ACK không tồn tại hoặc sai thiết bị không ghi DB/ACK.

Dedup dùng SHA-256 JSON chuẩn hóa, không cache RAM: telemetry so projection
đã ép kiểu PostgreSQL từ incoming và bản ghi đang lưu, giữ microsecond/numeric,
loại id/received_at/trip_id/session_id/out_of_range là cột server hoặc suy ra.
Events/command ACK so envelope JSON chuẩn hóa. Cùng ID và nội dung thì không
INSERT lại, vẫn sync-ack; khác nội dung/thiết bị thì log dedup_conflict, không ghi
và không ACK. Advisory lock transaction theo ID cùng khóa device ngăn race giữa
nhiều process. ACK dùng (device_id,ack_id); telemetry/event ID là toàn cục.

Sau **COMMIT thành công**, mới publish QoS1, retain=false vào
`devices/{device_code}/sync-acks`, đúng JSON:

```json
{"schema_version":1,"device_code":"SIM-01","kind":"telemetry","message_id":"<UUID đã commit>"}
```

Kind là telemetry/message_id, event/event_id hoặc command_ack/ack_id. **Status
không sync-ack.** Mỗi ACK dùng kết nối TLS sạch riêng, không reconnect/offline
queue; publish lỗi sau commit không rollback. Thiết bị giữ SD, gửi lại dữ liệu;
dedup đọc DB và xác nhận lại. MQTT PUBACK của thiết bị không thay sync-ack này.

ACK command khóa device trước command, cùng thứ tự publisher. Chỉ command sent,
chưa quá expires_at mới chuyển acked_applied/acked_rejected hoặc failed với
device_failed. Config tương ứng applied đặt applied_at; rejected failed với
reason, failed dùng reason hoặc device_failed. ACK cho terminal hoặc sent đã
quá hạn chỉ lưu lịch sử, không đổi command/config; publisher vẫn chịu trách nhiệm
quét timeout. Không hoàn ngân sách manual_off_issued_seconds.

Status nhận schema_version/device_code/boot_id/connection_id/state. Status
online và offline Last Will được xử lý theo thứ tự nhận (FIFO trong process),
cập nhật connection_state/id/boot_id, last_received_at/updated_at. Không đụng
telemetry, active_boot_id, last_sequence_no hay last_fresh_sample_at; online
retained không chứng minh cảm biến tươi. Không ghi telemetry hoặc ACK từ status.

`npm run test:ingest` reset DB local với 13 migration, seed/provision/sync rồi
chạy PostgreSQL và Mosquitto TLS thật. Ca b SELECT bằng kết nối DB độc lập ngay
khi nhận sync-ack. Ca r dùng TCP proxy TLS end-to-end: kết nối sync-ack mới chỉ
được ngắt sau khi SELECT thấy commit, rồi dừng broker thật. Gửi lại sau phục hồi
chỉ có một dòng và nhận lại ACK; không mock DB/MQTT, không hook test trong code
sản phẩm. Test cũ trong bước này chỉ cập nhật số đếm migration lên 13.

Chưa latest state nâng cao/boot sessions (3.2), gán chuyến (3.3), cảnh báo/phục
hồi (3.4), rollup (3.5), đánh giá chuyến hay simulator/firmware. Test chỉ SIM-01/02,
không gửi command tới thiết bị thật. Sau npm test chạy lại db:seed,
device:provision, svc:provision, mqtt:sync, restart broker rồi bật ingest/publisher.

## Bước 2.8 — Cảnh báo và thông báo

Migration duy nhất của bước này: `20261129072704_alerts_version.sql` (migration
thứ 12), thêm alerts.version integer NOT NULL DEFAULT 1 CHECK(version >= 1).
Không trigger, không đổi 11 migration trước, quyền, ACL hoặc cấu hình Auth.

| Endpoint | Phạm vi / body |
|---|---|
| GET /api/v1/alerts?status=open | Admin tất cả; driver theo trips.driver_id; customer theo chủ lô, như RLS hiện có. Status tùy chọn: open/acknowledged/resolved |
| GET /api/v1/alerts/:id | Cùng phạm vi, kèm alert_events theo created_at/id tăng dần |
| POST /api/v1/alerts/:id/acknowledge | Admin/driver được giao, alerts.acknowledge; body version |
| POST /api/v1/alerts/:id/resolve | Chỉ admin, alerts.resolve; body version, resolution_note không rỗng/không toàn khoảng trắng |
| GET /api/v1/notifications?limit=20&cursor=... | Chỉ user_id của người gọi, kể cả admin; trả items, next_cursor |
| POST /api/v1/notifications/:id/read | Chỉ người nhận, notifications.mark_read; body rỗng |

POST cần Idempotency-Key UUID và trả 200. Version bắt buộc là integer >= 1.
Mutation cảnh báo theo đúng thứ tự trong transaction: khóa dòng alerts bằng
SELECT FOR UPDATE → phạm vi/quyền → trạng thái → version → UPDATE cùng câu lệnh
`version=version+1 WHERE id=... AND version=...` → alert_events → audit_logs.
Open chỉ acknowledge một lần; admin resolve trực tiếp open hoặc acknowledged.
Resolve open giữ acknowledged_at/by null; resolve sau acknowledge giữ nguyên
thông tin xác nhận. Resolved là cuối. Ghi chú được trim trước khi lưu.

Sai trạng thái trả 422 UNPROCESSABLE **trước** kiểm tra version, kể cả resolved
với version cũ/mới. Version lệch khi trạng thái vẫn cho phép trả
409 VERSION_CONFLICT/details.current_version. Hai resolve đồng thời cùng version
trả đúng một 200, một 422; version chỉ tăng một lần, một event/audit resolved.
Driver khác nhận 404 trước trạng thái/version. Customer acknowledge và driver
resolve nhận 403 qua guard. Thiếu version/ghi chú, ghi chú toàn khoảng trắng,
filter/cursor/limit sai trả 400 VALIDATION_FAILED. Ngoài phạm vi/không tồn tại 404.

Thông báo sắp created_at DESC, id DESC; limit mặc định 20, hợp lệ 1..100. Cursor
opaque base64url mang timestamp UTC đủ 6 chữ số microsecond và UUID, không phải
offset. Giữ chính xác khi nhiều bản ghi trùng thời gian hoặc chỉ khác microsecond;
next_cursor=null khi hết trang. Cursor không cấp quyền: mọi trang đều lọc user_id.
Read dùng khóa dòng, giữ read_at ở lần đầu; gọi lại vẫn 200 và cùng read_at.
Mỗi request mới ghi audit notifications.mark_read; replay cùng Idempotency-Key
không chạy lại mutation/audit. Idempotency crash gap đã ghi ở bước 2.1 vẫn còn.

API không tạo alerts hoặc thông báo, không có route tạo cảnh báo; chỉ thêm
alert_events acknowledged/resolved cho chuyển trạng thái thành công. Engine sinh
cảnh báo/phục hồi (3.4), email/push chưa có; realtime không đổi và chưa kiểm thử
qua WebSocket. Integration test dùng PostgreSQL/Auth thật, alerts và opened events
được chuẩn bị bằng SQL, không xem đó là bằng chứng engine đã hoạt động.
`npm run test:alerts` chạy suite này trên DB local đã áp dụng 12 migration.
Các suite cũ chỉ cập nhật số migration 11→12 theo thay đổi được duyệt.

## Bước 2.7 — Publisher và hạn lệnh

Chạy process riêng bằng `docker compose up -d --build publisher`. Container dùng
`secrets/services/svc-publisher.env` (SERVICE_USER/SERVICE_PASSWORD) và CA TLS;
API tiếp tục chỉ ghi command/outbox. Không thay ACL hoặc migration.

Worker poll mỗi giây, khóa tối đa 20 outbox `pending`, `available_at <= now()`
bằng `FOR UPDATE SKIP LOCKED`, chỉ topic `device_command.enqueued`. Topic khác
giữ nguyên. Outbox lock giữ qua lúc gửi; attempt được reserve/commit bằng một
transaction riêng **trước** MQTT. Tối đa 3 attempt tại mốc 0/10/20 giây kể từ
attempt đầu. Reservation bị bỏ dở do crash vẫn tiêu thụ lượt, không được gửi lại
cùng attempt_no. Log chỉ metadata command_id/device_id/attempt_no và kết quả.

MQTT QoS 1, `devices/{device_code}/commands`, retain=false, gửi đúng JSON đã
cấp. Mỗi attempt có kết nối TLS riêng và timeout tối đa 2 giây (không vượt hạn
lệnh), reconnect tự động tắt. Khi lỗi, đóng kết nối/queue; lượt sau kết nối lại.
Không có packet chờ tự gửi sau expiry khi broker phục hồi. Gửi thành công đưa
queued → sent và outbox → published; không retry sau PUBACK thành công. Ba lượt
lỗi đưa command → failed/publish_failed và cấu hình nhiệt tương ứng → failed.

**Quyết định 2.7 thay giới hạn cũ của 2.6:** worker quét cả command queued/sent
đã quá expires_at, kể cả outbox đã published. Command → timed_out/expired;
set_target_range đưa cấu hình tương ứng → failed/expired. Outbox được published.
Không tạo lại command/config, không kéo dài hạn, không hoàn ngân sách OFF.
Admin muốn cấu hình lại phải tạo phiên bản mới. Khi worker tắt, DB giữ trạng thái
cho đến lần quét sau khi worker chạy lại. Command terminal được skip, không hồi sinh.

Chưa có ACK ingest (3.1). Quy tắc dành cho 3.1: ACK khi command còn sent có thể
chuyển acked_applied/acked_rejected; ACK sau timed_out chỉ thêm lịch sử trong
device_command_acks, **không đổi trạng thái command/config**. Chưa firmware F2.
MQTT QoS 1 và crash sau publish trước commit DB có thể tạo packet trùng;
command_id cần được firmware dedup. Khóa SQL ngăn hai worker cùng xử lý một
outbox đồng thời, không cung cấp giao dịch nguyên tử PostgreSQL + broker.

`npm run test:publisher` reset **DB local**, seed/provision/sync, restart broker,
chạy PostgreSQL/Auth/Mosquitto TLS thật. Ca retry tạm dừng broker thật rồi mở lại;
không mock DB/MQTT. Test dùng SIM-01..03, không gửi tới CT-001. `npm test` dừng
container publisher để tránh tiêu thụ fixture các suite API, và chạy suite
publisher riêng trước reset/seed cuối. Sau test chạy lại db:seed,
device:provision, svc:provision, mqtt:sync, restart mosquitto rồi khởi động publisher.

## Bước 2.6 — Relay tay, phương án B

**Thay đổi quyền có chủ đích:** phương án B của bước 2.6 thay quy định admin-only
trong BE-0/plan cũ. Migration `20261127164727_driver_relay_control.sql` chỉ INSERT
một dòng role_permissions: driver + relay.control. Không thêm permission, table
grant hay quyền khác; giữ nguyên 10 migration cũ. Driver vẫn không tạo được cấu
hình nhiệt hoặc ghi trực tiếp bảng nghiệp vụ. Test kiểm tra toàn bộ danh sách
quyền driver bằng chính xác tập baseline cộng relay.control.

| Endpoint | Quyền / dữ liệu |
|---|---|
| POST /api/v1/trips/:id/commands | admin hoặc driver được giao, relay.control; body state, duration_seconds, version |
| GET /api/v1/trips/:id/commands | admin hoặc driver được giao; lịch sử relay và ngân sách chung |
| GET /api/v1/device-commands/:command_id | Giữ phạm vi/ACK reader của 2.5 |

POST trả 202 với command_id, status=queued và manual_off_remaining_seconds.
Khách POST nhận 403 FORBIDDEN; driver khác POST nhận 404 NOT_FOUND. GET ngoài
phạm vi hoặc customer nhận 404. Mọi request vẫn qua JWT/account_access active;
mutation cần Idempotency-Key UUID và version trip hiện tại. **Không tăng trips.version**
khi cấp lệnh, kể cả khi cập nhật manual_off_issued_seconds.

State chỉ on/off, duration_seconds nguyên 1..1800, mặc định 600; field khác bị từ
chối (type do server cố định set_relay_manual). Chuyến phải in_transit; mẫu cảm
biến last_fresh_sample_at phải trong 60 giây. Sai trạng thái/thiếu hoặc cũ telemetry
trả 422 UNPROCESSABLE; payload sai trả 400 VALIDATION_FAILED; version cũ trả
409 VERSION_CONFLICT/current_version.

Admin và driver dùng chung **1200 giây OFF/chuyến**. Đây là tổng thời lượng lệnh
đã cấp, không phải thời gian relay/máy nén tắt thực tế. OFF cộng ngay trong transaction;
ON không cộng. Không hoàn khi ACK rejected, hết hạn, publish_failed hoặc superseded.
OFF vượt tổng (kể cả OFF1800 với tổng ban đầu 0) trả 409 CONFLICT với
details.remaining_seconds. Kiểm tra ngân sách trước slot lệnh để luôn báo số dư
khi cả hai điều kiện đều không đạt. Mọi command queued/sent cùng device, kể cả
set_target_range, đều chiếm slot; slot bận trả 409 CONFLICT. Không tự supersede
lệnh cũ khi gửi relay. Command có expires_at đã qua nhưng vẫn queued/sent vẫn
chặn; publisher/expiry xử lý ở 2.7.

API khóa shipment → trip → device theo cùng thứ tự với 2.4/2.5. Cấp command,
wire payload schema_version=1, issued_at UTC/expires_at+30 giây, outbox pending
topic device_command.enqueued, audit và cộng OFF cùng transaction. Unique index
DB và CHECK manual_off_issued_seconds 0..1200 là lớp cuối. Hai actor đồng thời
không thể vượt tổng. Test gây lỗi constraint ở audit cuối chứng minh rollback
command/outbox/ngân sách/audit và cho retry cùng key.

GET trả commands (chỉ set_relay_manual), manual_off_issued_seconds và
manual_off_remaining_seconds, gồm cả command đã kết thúc; không tính ngân sách
từ trạng thái command. GET device-command/ACK giữ nguyên endpoint 2.5.

Giới hạn: API chỉ ghi DB/outbox, không MQTT hoặc đọc outbox; chưa ACK ingest,
retry/publisher, expiry job hoặc logic thiết bị F2. Test telemetry/status command
được chèn/đổi bằng SQL; không coi đó là bằng chứng relay vật lý. MQTT observer chỉ
subscribe SIM-01, không publish probe. Giới hạn crash giữa commit nghiệp vụ và lưu
response idempotency của 2.1 vẫn còn.

Chuỗi npm test: core → profiles → shipments → trips → temperature-configs → relay
→ reset/seed → MQTT. Test baseline chỉ cập nhật số migration thành 11 và kỳ vọng
relay.control cho driver theo thay đổi đã duyệt; các assertion nghiệp vụ khác giữ
nguyên. Sau test khôi phục seed/device/service/MQTT theo runbook.

## Bước 2.5 — Cấu hình nhiệt và lệnh queued

Không thêm migration hoặc quyền. POST `/api/v1/trips/:id/temperature-configs`
chỉ admin có `temperature_configs.create`, bắt buộc Idempotency-Key và body
`target_min`, `target_max`, `version` của trip. Dải trong [-25,-15], bội 0.5 và
độ rộng ít nhất 2°C; dải sai trả 400 VALIDATION_FAILED. Chuyến phải scheduled
hoặc in_transit, khác trả 422 UNPROCESSABLE; version cũ trả 409 VERSION_CONFLICT.

**Chủ đích đã chốt:** tạo cấu hình kiểm tra nhưng không tăng `trips.version`.
API khóa shipment → trip → device; lấy và tăng `devices.next_config_version_no`
trong transaction. Counter theo thiết bị tăng xuyên các chuyến, không reset.
Hai request đồng thời cùng version trip đều có thể trả 201, nhận hai số cấu hình
khác nhau; cấu hình được tạo sau supersede cấu hình trước. `version` trong dòng
cấu hình là version của bản ghi cấu hình, khác với trips.version và config_version_no.

Cùng transaction: supersede mọi config approved/sent của thiết bị và tăng version
các dòng đó; fail mọi command queued/sent với superseded_command; tạo config mới
approved, command set_target_range queued, outbox pending và audit cho mọi thao tác.
Wire payload có schema_version=1, command_id UUID, type=set_target_range,
config_version_no, target_min/max, issued_at UTC, expires_at=issued_at+30 giây.
Outbox dùng topic `device_command.enqueued`, payload chỉ command_id/device_id.
Response 201 có id cấu hình, config_version_no, command_id. Config applied/failed
và command đã kết thúc được giữ nguyên. Rollback hoàn tác cả counter/supersession,
các dòng mới và audit; test kiểm chứng bằng lỗi constraint thật ở cuối transaction.

GET `/api/v1/trips/:id/temperature-configs`: admin/driver được giao; ngoài phạm vi
và customer trả 404. GET `/api/v1/device-commands/:command_id` trả metadata trạng
thái/failure_reason và `acks` (ack_id, result, reason, retry_after_seconds, received_at)
cho admin/driver được giao; ngoài phạm vi trả 404, không có command payload hay raw ACK.
ACK reader dùng bigint FK nội bộ; UUID command_id là định danh trên API/wire.

Depart chọn cấu hình có config_version_no lớn nhất của chuyến, status khác
superseded, kiểm tra device_latest_state.config_version_no khớp và mẫu tươi trong
60 giây, rồi gán departure_config_version_id cùng transaction khởi hành. Không chờ
ACK applied. Không có config hợp lệ thì giữ hành vi 2.4, departure_config_version_id=null.
Cấu hình tạo khi in_transit không thay đổi pin cấu hình tại thời điểm departure.

API không import MQTT, không publish, không đọc/xử lý outbox. Event của command cũ
đã superseded vẫn pending; publisher 2.7 phải đối chiếu trạng thái command trước gửi.
ACK ingest chưa triển khai (3.1); test ACK reader chèn ACK bằng SQL. Telemetry trong
test cũng được chèn SQL, không kiểm thử ingest. Chưa relay tay hoặc retry/publisher.
Giới hạn crash giữa commit nghiệp vụ và lưu response idempotency 2.1 vẫn còn.

`test:temperature-configs` chạy riêng sau trips, trước reset seed, giữ audit append-only.
Ca không publish dùng MQTT subscriber thật của SIM-01, chỉ subscribe (không publish
probe); cần broker 1.9 đang chạy với credential đã provision và chứng chỉ local.
Nó xác nhận không nhận UUID lệnh mới, command vẫn queued, outbox pending/attempts=0,
không có command attempt. Sau toàn bộ test khôi phục seed/device/service/MQTT như runbook.

## Bước 2.4 — Chuyến và bằng chứng

Không thêm migration, không thay cấu hình Auth/Storage hay policy. Mọi mutation
bắt buộc Idempotency-Key và version của **trip**. Tài xế phải active và được giao
chuyến; tài xế khác nhận `404 NOT_FOUND`, khách/admin gọi depart nhận `403 FORBIDDEN`.

| Endpoint | Điều kiện / kết quả |
|---|---|
| POST /api/v1/trips/:id/depart | trips.depart; scheduled; last_fresh_sample_at trong 60 giây; trả 200 |
| POST /api/v1/trips/:id/complete | trips.complete; in_transit, có delivery_proofs; trả 200 |
| POST /api/v1/trips/:id/proof | delivery_proofs.upload; in_transit; multipart; trả 201 |
| PATCH /api/v1/trips/:id/notes | trips.update_notes; scheduled/in_transit; body version, driver_notes |
| GET /api/v1/trips; GET /api/v1/trips/:id | admin thấy tất cả; driver chỉ chuyến của mình; customer dùng view |

Depart/complete khóa shipment trước rồi trip theo cùng thứ tự với API hủy lô.
Trạng thái chuyến và lô phải tương ứng; sai trạng thái/telemetry thiếu hoặc cũ/
complete thiếu bằng chứng trả `422 UNPROCESSABLE`. Trạng thái được kiểm tra trước
version: hai request depart khác key đồng thời trả đúng một 200 và một 422;
version cũ khi chuyến còn scheduled trả `409 VERSION_CONFLICT`.
Depart cập nhật cả hai sang in_transit và đặt departed_at. Complete đặt cả hai
completed, completed_at, result=pending_evaluation; không tự pass/fail. Version
của cả hai tăng trong cùng transaction với audit. Notes chỉ sửa driver_notes
và tăng version trip; các trường khác bị từ chối.

Upload dùng field `file`, `version` và `signed_by` tùy chọn. Version multipart là
chuỗi số nguyên; JSON depart/complete/notes dùng số nguyên. Chỉ nhận JPEG/PNG có
magic bytes phù hợp MIME, tối đa **5 × 1024 × 1024 byte**, kể cả đúng biên 5 MB.
Không lấy tên hoặc đường dẫn do client gửi để đặt object. Server dùng service role
ghi `delivery-proofs/proofs/{trip_id}/{uuid}.jpg|png`; bucket vẫn private, client
không được đọc object trực tiếp. Proof thành công trả photo_path và trip_version
mới để complete; gửi proof thứ hai khác key trả `409 CONFLICT`.

Global upload interceptor chạy sau guard và trước idempotency: hash tính trên các
field và SHA-256 của bytes ảnh, không phụ thuộc boundary multipart hoặc tên file.
Cùng key/cùng ảnh replay response; cùng key/khác ảnh trả IDEMPOTENCY_KEY_REUSED.
Ảnh không vào response, log hoặc audit. Proof ghi audit cho delivery_proofs và
version trip. Nếu DB thất bại sau Storage upload, service xóa object vừa tạo;
cleanup thất bại ghi request_id/path để xử lý thủ công và trả INTERNAL.

Giới hạn bước này: telemetry trong test được chèn trực tiếp vào device_latest_state
và telemetry_readings; **chưa kiểm thử ingest/MQTT**, để BE-3.1. Kiểm tra cấu hình
nhiệt/config_version_no đã được bổ sung ở BE-2.5 phía trên; test 2.4 vẫn dùng chuyến chưa cấu hình.
Đánh giá pass/fail để 3.6. GET chưa phân trang; chưa thêm endpoint signed URL.
Storage/DB không có distributed transaction: process crash giữa upload và commit
có thể để lại object cần dọn. Giới hạn crash giữa commit DB và lưu response của
interceptor idempotency 2.1 vẫn còn.

`test:trips` dùng PostgreSQL/Auth/Storage local thật. Test xóa các object Storage
do mình tạo, giữ audit append-only đến reset của test:seed. Chuỗi `npm test` chạy
core → profiles → shipments → trips → seed/reset → MQTT; sau đó khôi phục bốn
lệnh seed/device/service/MQTT theo runbook bên dưới.

## Bước 2.3 — API lô hàng

Không thêm migration hoặc trigger. Dùng CHECK dải nhiệt và bốn partial unique index
trên tài nguyên chuyến từ BE-1. Các route `/api/v1/shipments` đi qua guard, kiểm tra
account_access/quyền mỗi request và dùng envelope lỗi chuẩn.

| Endpoint | Quyền / trạng thái |
|---|---|
| POST /shipments | customer, shipments.create; tạo draft/version 1, trả 201 |
| PATCH /shipments/:id | customer chủ sở hữu, shipments.update; draft/pending_review |
| POST /shipments/:id/submit | customer chủ sở hữu, shipments.submit; draft → pending_review |
| POST /shipments/:id/approve | admin, shipments.approve; pending_review → approved |
| POST /shipments/:id/reject | admin, shipments.reject; pending_review → rejected, cần rejected_reason |
| POST /shipments/:id/assign | admin, shipments.assign; approved → scheduled và tạo trip scheduled |
| POST /shipments/:id/cancel | shipments.cancel; customer: draft/pending_review; admin: thêm approved/scheduled |
| GET /shipments; GET /shipments/:id | customer chỉ lô của mình; admin tất cả; driver trả 404 |

POST nhận product_type, temp_min, temp_max, warehouse_notes tùy chọn. `customer_id`
nếu gửi lên bị bỏ qua; chủ lô lấy từ principal đã xác thực. Create khởi tạo version 1
vì chưa có entity trước đó; mọi cập nhật/action sau create bắt buộc body.version.
Mọi mutation bắt buộc Idempotency-Key UUID. PATCH không cho sửa chủ hoặc status;
chỉ các action nêu trên đổi trạng thái. Từ chối cần lý do không rỗng sau khi trim;
rejected/cancelled là trạng thái cuối của các thao tác bước này.

Mã lỗi thống nhất: sửa/hủy sai trạng thái và tài nguyên không active/không đủ dải
trả `422 UNPROCESSABLE`; tranh tài nguyên chuyến trả `409 CONFLICT`; version cũ
trả `409 VERSION_CONFLICT` với current_version. Ngoài phạm vi và không tồn tại
đều trả `404 NOT_FOUND`. Dải nhiệt kiểm tra trong API và CHECK DB: [-25,-15],
bước 0.5, độ rộng ít nhất 2°C; PATCH kiểm tra dải sau khi ghép với giá trị hiện có.

Trong transaction service role, API khóa shipment và so version, rồi khóa xe,
account_access tài xế và thiết bị theo thứ tự cố định khi phân công. Xe, tài xế
và thiết bị phải active; tài xế phải có role driver. Xe phải có đủ hai biên nhiệt
để bao phủ dải shipment. Kiểm tra chuyến scheduled/in_transit và unique index DB
ngăn trùng xe/tài xế/thiết bị/lô, kể cả hai request đồng thời.
Phân công tạo trip và đổi shipment cùng transaction, ghi audit cho cả hai.
Admin hủy lô scheduled thì khóa/hủy trip scheduled, tăng version của cả hai
và ghi audit trong cùng transaction. Không đặt lô về approved khi hủy toàn lô.

Test `test:shipments` chạy sau core/profiles, trước reset của seed để cách ly
fixture có audit append-only. Test gây lỗi DB thật kiểm chứng rollback shipment,
trip và audit; không sửa assertion baseline hay nới quyền. `npm test` chạy đủ các
suite rồi cần khôi phục seed/device/service/MQTT theo runbook.

Giới hạn: chưa depart/complete, cấu hình nhiệt/lệnh, publisher hay cảnh báo.
Không thay đổi lịch sử gán thiết bị/xe; không yêu cầu telemetry tươi/online ở assign.
GET list chưa phân trang. Giới hạn crash giữa commit dữ liệu và lưu response của
interceptor idempotency 2.1 vẫn còn; response chưa commit nguyên tử cùng nghiệp vụ.

## Hồ sơ và quản lý tài khoản

| Endpoint | Quyền / đầu vào |
|---|---|
| GET /api/v1/me | `profiles.read`; hồ sơ, role_code, status |
| PATCH /api/v1/me | `profiles.update`; full_name, phone, email, version; Idempotency-Key |
| POST /api/v1/accounts/:userId/suspend | `account.manage`; Idempotency-Key |
| POST /api/v1/accounts/:userId/activate | `account.manage`; Idempotency-Key |

Hồ sơ chỉ sửa theo chủ JWT. Version bắt buộc; UPDATE kiểm tra id/version và tăng
version trong cùng câu lệnh. Email trùng không phân biệt hoa thường trả
`409 CONFLICT`; version cũ trả `409 VERSION_CONFLICT`. Phone bỏ khoảng trắng,
kiểm tra tiền tố `0` hoặc `+84` và 9–10 chữ số theo sau. Admin tự suspend trả
`422 UNPROCESSABLE`. Sửa hồ sơ và trạng thái ghi audit cùng transaction DB.
Email ở PATCH /me chỉ cập nhật `profiles.email`, không đổi email đăng nhập
trong `auth.users`. Giới hạn crash giữa commit nghiệp vụ và lưu response
idempotency vẫn còn.

Schema vẫn giữ bảng `public.account_invitations` và quyền `account.invite`
từ migration cũ; API không còn sử dụng. Chưa xóa bảng, quyền hay dữ liệu DB.
Server Auth Admin tạo driver vẫn cần `SUPABASE_SECRET_KEY` hoặc
`SUPABASE_SERVICE_ROLE_KEY`; không còn bộ gửi SMTP riêng trong backend.

Kiểm thử hồ sơ/trạng thái nằm ở `test/profiles-accounts.integration.test.ts`.
`npm.cmd run test:unit` chỉ chạy danh sách unit test, không dùng DB hay container.
Các lệnh integration/full suite không được chạy trong bước dọn code này.

## Đăng ký theo ứng dụng và tạo tài khoản

Migration `20261207082106_signup_roles.sql` thay function của trigger đăng ký;
chỉ áp dụng thủ công sau migration `20261207075403_public_signup_profile.sql`.
App tài xế gửi `options.data.coldtrack_app = 'driver'` khi gọi Supabase signUp:
tài khoản được tạo với role `driver`, status `pending`, chưa có `activated_at`.
Web mặc định tạo `customer/active`; marker seed vẫn bỏ qua trigger.

`POST /api/v1/accounts` yêu cầu admin, quyền `account.manage` và header
`Idempotency-Key` là UUID. Body gồm `email`, `full_name`, `password`, `role`.
Role phải có trong DB và khác `admin`/`customer`; schema hiện tại chỉ còn `driver`.
API dùng Auth Admin với trusted `coldtrack_role`, tạo tài khoản active qua trigger,
trả `{ id, email, role }`; email trùng trả `409 EMAIL_ALREADY_EXISTS`.
Không có vai trò quản lý riêng trong schema hiện tại.

`POST /api/v1/accounts/:userId/activate` đã hỗ trợ pending → active và ghi người/thời
điểm duyệt. Guard và `/me` trả `403 ACCOUNT_PENDING` cho pending;
suspended hoặc không có quyền truy cập vẫn trả `403 ACCOUNT_INACTIVE`.
Web đăng xuất role driver; API vẫn cho driver active sử dụng ứng dụng riêng.

## Bước 2.1 — Guard API

API mặc định yêu cầu JWT và kiểm tra `account_access` cùng quyền trong DB mỗi request.
Chỉ route `@Public()` (health) bỏ qua guard. Các route `/_t` chỉ có trong module kiểm thử,
không được đăng ký trong AppModule production.

Đặt `SUPABASE_URL=http://127.0.0.1:54321` trong `.env` ở thư mục gốc repo.
Guard chỉ chấp nhận ES256/HS256, yêu cầu `exp`, audience `authenticated` và issuer
`SUPABASE_JWT_ISSUER` sau khi trim. Nếu chưa đặt hoặc để trắng, issuer giữ mặc định
`{SUPABASE_URL}/auth/v1` với dấu `/` cuối URL đã bỏ. ES256 luôn tải JWKS từ
`{SUPABASE_URL}/auth/v1/.well-known/jwks.json`, độc lập với issuer chấp nhận;
cache trong bộ nhớ 10 phút, giới hạn tải lại mỗi 60 giây, timeout 3 giây.
Không lấy được khóa cần thiết thì trả `401 UNAUTHENTICATED`.

HS256 chỉ được bật khi `SUPABASE_JWT_SECRET` có giá trị. Tại `coldtrack-be/`, lấy trường
`JWT_SECRET` từ `npm.cmd run --silent db:status -- --output json` và đặt vào `.env`
dưới tên `SUPABASE_JWT_SECRET`. Giữ secret trong file đã ignore, không đưa vào Git/frontend.
Không cần đổi cấu hình Auth hoặc `supabase/config.toml`.

Mọi lỗi có envelope `error: { code, message, details, request_id }` và header `X-Request-Id`.
`@Idempotent()` cung cấp claim/replay cho POST/PATCH/DELETE; `assertVersion` trả
`VERSION_CONFLICT` với `details.current_version`. Chưa có endpoint nghiệp vụ ở bước này.
Các transaction nghiệp vụ ở bước sau vẫn cần commit dữ liệu và response idempotency
trong cùng transaction theo BE-0; interceptor hiện tại chưa cung cấp tính nguyên tử đó.

## Bước 1.9 — MQTT TLS

Trong PowerShell tại `coldtrack-be/`, dùng Supabase local DoAnTotNghiep và chứng chỉ bước 0.2.
Sau khi reset DB, chạy theo thứ tự sau.

```powershell
$localStatus = npm.cmd run --silent db:status -- --output json | ConvertFrom-Json
$env:SUPABASE_URL = $localStatus.API_URL
$env:SUPABASE_SECRET_KEY = $localStatus.SECRET_KEY
npm run db:seed
npm run device:provision
npm run svc:provision
npm run mqtt:sync
docker compose up -d --build mosquitto ingest publisher
docker compose restart mosquitto
```

Simulator đọc `secrets/devices/SIM-XX.env`. Compose đọc hai file `secrets/services/svc-*.env`.
Git bỏ qua các file bí mật, `infra/mosquitto/config/passwd` (hash) và `acl` (sinh từ DB).
Sau reset sạch, provisioning dùng lại mật khẩu trong file hiện có. Thu hồi credential bằng cách
đặt `revoked_at` và `active=false`, sau đó chạy `npm run mqtt:sync -- --restart` để ngắt phiên.
Chạy provisioning với `-- --rotate` để thay credential cả nhóm. Sau khi xoay mật khẩu dịch vụ,
chạy `docker compose up -d --force-recreate ingest publisher` để nạp lại env_file.

`npm test` chạy core, seed rồi MQTT tuần tự. Broker chính dùng 8883. Broker kiểm thử bước 0.2
dùng cổng host 8884, mạng Compose riêng và cùng chứng chỉ. Trong container kiểm thử,
`mosquitto-test.conf` đọc `passwd-test` (mount từ `infra/mosquitto/secrets/passwords`) và `acl-test`.

```powershell
docker compose up -d mosquitto-test
docker compose exec -T mosquitto-test sh /mosquitto/scripts/test-tls.sh
```

## Bước 1.8 — Seed demo và kiểu Kysely

Chạy từ `coldtrack-be/` với stack local `DoAnTotNghiep` đang hoạt động. Lấy URL
và secret key từ CLI vào biến môi trường của terminal, tránh in kết quả status
ra màn hình. `DATABASE_URL` lấy từ `.env` gốc hoặc môi trường hiện tại.

```powershell
$localStatus = npm.cmd run --silent db:status -- --output json | ConvertFrom-Json
$env:SUPABASE_URL = $localStatus.API_URL
$env:SUPABASE_SECRET_KEY = $localStatus.SECRET_KEY
npm run db:reset
npm run db:seed
```

Seed tạo 1 admin, 3 khách và 5 tài xế qua Supabase Auth Admin API. Script server
gán vai trò trong `account_access` và tạo 5 xe với các thiết bị `SIM-01` đến
`SIM-04` và `CT-001`, mỗi thiết bị một phân công mở. Credential Mosquitto thuộc
bước 1.9. Đăng ký tự do chỉ tạo danh tính Auth, còn quyền admin đến từ server.

Thông tin đăng nhập demo được lưu trong `.env.local` đã được Git ignore. Seed
thường giữ nguyên mật khẩu các tài khoản đã tồn tại. Chạy
`npm run db:seed -- --reset-passwords` khi cần đổi chúng. Nếu email demo đã bị
đăng ký ngoài script, seed sẽ báo xung đột và yêu cầu xử lý tài khoản đó trước.

`npm run db:types` chạy `kysely-codegen` trên schema `public` và ghi ra
`libs/database/schema.ts`. Khi thay migration, reset DB local và chạy lại lệnh
này, sau đó đưa file kiểu cùng thay đổi migration vào Git.

`npm run db:types:check` dùng `kysely-codegen --verify` để sinh lại kiểu và so sánh
với file trong checkout. Lệnh trả mã lỗi nếu có drift. **Lệnh reset DB local và
xóa dữ liệu demo.** Repo chưa có workflow CI, nên chạy lệnh kiểm tra thủ công
trên `DoAnTotNghiep` với `DATABASE_URL` trỏ về cổng `54322`. Sau kiểm tra có thể
chạy lại seed để tạo dữ liệu demo.

## Bước 1.3 — Lô, chuyến, giao nhận và phiên thiết bị

Migration `../supabase/migrations/*_shipments_trips.sql` thêm đúng bốn bảng
`shipments`, `trips`, `delivery_proofs`, `device_sessions`; giữ nguyên 1.1/1.2.
Dải shipment trong [-25,-15], min < max, rộng **hơn** 1°C (1°C cũng bị từ chối),
hai biên bội 0.5. Shipment bị từ chối phải có lý do khác rỗng.

Bốn partial unique index riêng trên `shipment_id`, `vehicle_id`, `driver_id`,
`device_id` của trips, với predicate `status IN ('scheduled','in_transit')`,
bảo vệ cả trường hợp scheduled lẫn in_transit. Completed/cancelled không giữ
tài nguyên. CHECK buộc timestamp khởi hành/hoàn thành hợp lệ và tổng manual off
trong [0,1200]. `result` mặc định NULL, không tự pass khi complete. FK của
`departure_config_version_id` chưa tạo, dành bước 1.5.

Client chỉ SELECT theo RLS và helper 1.1: admin đọc shipment chưa xóa mềm và
mọi trip/proof; customer chỉ đọc shipment của mình chưa xóa mềm; driver chỉ
đọc trip/proof của mình, không đọc bảng shipment trực tiếp. Customer không đọc
trực tiếp trips/proofs; view dành cho khách ở bước 1.7. Pending/suspended không
đọc các bảng này; anon không có SELECT. Sessions hoàn toàn server-only. Không
có client write grant/policy trên bất kỳ bảng mới nào.

Không có trigger mới, kể cả trigger cập nhật `updated_at`. API bước 2.x chịu
trách nhiệm cập nhật timestamp và đồng bộ trạng thái lô/chuyến trong cùng một
transaction. Bước này chỉ lưu `photo_path` dạng chuỗi đường dẫn object riêng tư;
chưa tạo bucket, URL ảnh hoặc kiểm tra sự tồn tại object trong Storage.

Migration `*_fix_device_sessions_boot_index.sql` cho phép một boot có nhiều
phiên đã đóng, kể cả trên cùng chuyến. Index thường `(device_id, boot_id)` hỗ trợ
tra cứu. Index unique có điều kiện `ended_at IS NULL` giới hạn mỗi thiết bị tối đa
một phiên mở. `trip_id` có thể là NULL. Việc gán mẫu theo thời gian và monotonic
thuộc các bước ingest sau.

`test/shipments-trips.integration.test.ts` dùng PostgreSQL thật qua DATABASE_URL,
fixture server-side trong transaction được rollback. Kiểm tra constraint, từng
unique index, RLS cho nhiều chủ sở hữu/tài xế, soft delete, quyền proof/session,
không ghi client, timestamp UTC, FK trì hoãn và không tự đổi trạng thái/result.
Mục test m của yêu cầu ghi “năm bảng” nhưng liệt kê bốn: test bao phủ đúng bốn
bảng ở trên, không tạo thêm bảng thứ năm.

## Bước 1.2 — Xe, thiết bị và phân công

Migration `../supabase/migrations/*_resources_vehicles_devices.sql` bổ sung bốn
bảng, không sửa migration 1.1 và không thêm dữ liệu demo. Status theo quyết định
đã chốt của bước 1.2: xe `active` (mặc định), `maintenance`, `inactive`; thiết bị
`active` (mặc định), `disabled`, `retired`. Online/offline không thuộc status này.
Các timestamp là `timestamptz`; reuse trigger cập nhật timestamp của bước 1.1.

Hai partial unique index `WHERE valid_to IS NULL` giới hạn một phân công mở
cho mỗi thiết bị và mỗi xe. Phải đóng phân công cũ trước khi mở phân công mới.
Không chặn chồng lấn giữa các khoảng lịch sử đã đóng. `devices.vehicle_id`
và lịch sử phân công sẽ được đồng bộ trong transaction server khi triển khai API;
migration này không tự tạo trigger đồng bộ hoặc logic chuyến.

RLS dùng lại `current_account_role()` và `has_permission()`. Chỉ admin active có
quyền đọc tài nguyên theo permission; driver/customer chưa có policy vì cần phạm
vi chuyến ở bước 1.3/1.7. Client không có quyền ghi trên cả bốn bảng. Credential
không có SELECT grant/policy cho bất kỳ client nào, kể cả admin.

`libs/credentials/mosquitto-hash.ts` cung cấp hàm async
`hashMosquittoCredential(password)` bằng crypto chuẩn của Node: PBKDF2-HMAC-SHA512,
220.000 vòng, salt ngẫu nhiên 64 byte, derived key 64 byte. Kết quả là phần hash
`$7$iterations$base64(salt)$base64(digest)` tương thích `mosquitto_passwd
-H sha512-pbkdf2`, không chứa username hoặc password rõ. Chọn thuật toán này để
dùng trực tiếp định dạng password file Mosquitto; chỉ định rõ thuật toán thay vì
phụ thuộc default của từng phiên bản. Số vòng cao làm tăng chi phí thử mật khẩu;
cần đo hiệu năng broker trước khi provisioning thiết bị thật ở bước 1.9.
Tham chiếu: https://mosquitto.org/man/mosquitto_passwd-1.html.

DB chấp nhận salt 12 byte của định dạng cũ và 64 byte của định dạng mới.
DB kiểm tra định dạng hash và partial unique index `WHERE active` bảo đảm tối đa
một credential active/thiết bị. `provisioning_status` giữ dạng text nullable như
đặc tả, không tự đặt enum trước bước provisioning. Hàm hash không lưu credential,
không ghi password file hay cấp tài khoản thiết bị. Không thể xác minh một giá trị
thật sự là hash chỉ bằng cấu trúc chuỗi; server phải dùng hàm hash thay vì nhận
`credential_hash` do client gửi vào.

Chạy `npm run db:reset`, `npm run lint`, `npm test`, `npm run build` tại
`coldtrack-be/` (reset xóa dữ liệu local project gốc `DoAnTotNghiep`). Test mới
dùng PostgreSQL thật, fixture trong transaction rollback, cộng hai container
Mosquitto tạm `--network none --rm` không publish cổng: đối chiếu hash native và
kiểm chứng broker chấp nhận hash 220.000 vòng. Cần Docker đang chạy và có image
`eclipse-mosquitto:2`; không dùng credential thật, không sửa broker Compose/ACL.

## Bước 1.1 — Baseline tài khoản

Project Supabase hiện hành là `DoAnTotNghiep`, cấu hình tại
`../supabase/config.toml`; migration duy nhất cho bước này nằm trong
`../supabase/migrations/`. Không dùng `coldtrack-be/supabase/` để migrate/reset.
Các script `db:*` đã thêm `--workdir ..` để trỏ đúng project gốc.

Migration tạo `roles`, `permissions`, `role_permissions`, `profiles`,
`account_access`, hai helper RLS và dữ liệu tham chiếu hệ thống. Client chỉ
được SELECT theo RLS, không được ghi kể cả hồ sơ của mình. `profiles.update`
là capability dành cho PATCH /me bước 2.2, không phải SQL UPDATE grant.
Helper chỉ nhận vai trò/quyền của account active từ DB, không tin role metadata JWT.
Permission không thay thế việc kiểm tra chủ sở hữu, chuyến và trạng thái ở bước sau.

```powershell
# Chạy tại coldtrack-be/, sau khi xác minh stack DoAnTotNghiep:
npm run db:status
# Lệnh sau XÓA dữ liệu local rồi dựng lại từ migrations:
npm run db:reset
npm run lint
npm test
npm run build
```

Integration test dùng `DATABASE_URL` từ môi trường hoặc `.env` gốc. Test tạo user
trong `auth.users` bằng Supabase Auth Admin với service-role key, tạo fixture
public bằng SQL `service_role`, rồi kiểm thử `SET LOCAL ROLE authenticated/anon`
và JWT claims trên PostgreSQL thật. Fixture public luôn rollback; Auth fixtures
được xóa sau test. Không có seed demo. Key lấy từ `SUPABASE_SERVICE_ROLE_KEY`
nếu được truyền; nếu thiếu, test đọc qua Supabase CLI `status` ở project gốc,
không ghi key ra file/log. `SUPABASE_URL` mặc định `http://127.0.0.1:54321`.
Không cấp INSERT trực tiếp vào `auth.users` cho service_role để phục vụ test.
Schema dùng `timestamptz` và cập nhật `updated_at` bằng trigger.

## Bước 0.2 — Docker Compose TLS

Compose có bốn service `mosquitto`, `api`, `ingest`, `publisher` (dùng `apps/worker`).
Supabase chạy riêng trên host; không thêm service PostgreSQL. Cả ba app dùng
`DATABASE_URL=postgresql://postgres:postgres@host.docker.internal:54322/postgres`.
Chỉ publish cổng loopback 3000 (API) và 8883 (MQTT TLS).

API trong Compose luôn dùng `SUPABASE_URL=http://host.docker.internal:54321`;
không lấy URL loopback từ `.env` của host vì trong container loopback là chính API.
`SUPABASE_JWT_SECRET` và `CORS_ORIGINS` lấy từ môi trường chạy lệnh hoặc `.env`
tại `coldtrack-be/`, không tự đọc `.env` ở gốc repo. Secret mặc định để trống;
chỉ bắt buộc khi xác minh token HS256. Không đưa secret thật vào Git hoặc frontend.

Entrypoint API và bootstrap dùng chung cấu hình CORS: tách origin bằng dấu phẩy,
trim và bỏ phần tử rỗng; mặc định `http://localhost:5173` nếu chưa đặt hoặc để trắng.
Cho phép header `Authorization`, `Content-Type`, `Idempotency-Key`; không bật cookie
credentials. Vite hiện không ghi đè cổng mặc định 5173.

Compose cố định `SUPABASE_JWT_ISSUER=http://127.0.0.1:54321/auth/v1` để khớp issuer
Supabase local; không lấy issuer này từ `.env`. JWKS vẫn dùng URL nội bộ:
`http://host.docker.internal:54321/auth/v1/.well-known/jwks.json`.
Chỉ tách cấu hình issuer khỏi URL tải khóa; vẫn kiểm tra chính xác `iss`, audience,
thời hạn và chữ ký với allowlist ES256/HS256. Unit test không dùng token/khóa thật;
token Supabase thật và JWKS thật cần được kiểm chứng khi môi trường chạy.

Chạy tại `coldtrack-be/`, với Docker Desktop và Supabase local đang chạy:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File infra/mosquitto/scripts/gen-certs.ps1
docker compose config --quiet
docker compose up -d --build
docker compose ps
curl.exe -i http://localhost:3000/api/v1/health
docker compose up -d mosquitto-test
docker compose exec -T mosquitto-test sh /mosquitto/scripts/test-tls.sh
docker compose logs ingest publisher
```

Script thiết lập chạy một lần, dùng OpenSSL trong container tạm để tạo CA local,
chứng chỉ server có SAN `mosquitto`, `localhost`, `127.0.0.1` (hạn 365 ngày),
và mật khẩu ngẫu nhiên cho `coldtrack-test`. Không in mật khẩu; script từ chối
ghi đè credential đã có. `certs/` và `secrets/` được ignore; không commit chúng.
Nếu cần dùng client khác: username `coldtrack-test`, password đọc từ
`infra/mosquitto/secrets/test-password`, CA là `infra/mosquitto/certs/ca.crt`.
Không tắt kiểm tra chứng chỉ TLS. User này chỉ được đọc/ghi `coldtrack/test/#`.
Password/ACL thiết bị cũ được giữ trên đĩa nhưng không được broker dùng ở bước 0.2;
provisioning và ACL theo thiết bị thuộc bước 1.9. Không chạy `local:configure`
để tạo credential cho bước này.

Ingest/publisher chỉ kiểm tra DB bằng `select 1`, kết nối MQTT và ghi log
`DB connected` / `MQTT connected`; không subscribe, ACK hay publish nghiệp vụ,
không mở HTTP endpoint. DB/MQTT lỗi thì ghi log và thử lại sau 5 giây.
API health vẫn HTTP 200 khi DB lỗi; Docker healthcheck chuyển unhealthy.
Trước khi Compose chạy cần dừng API host cũ nếu đang chiếm cổng 3000.

Kiểm tra DB tắt/khôi phục, không dùng `db:reset`:

```powershell
npm run db:stop
curl.exe -i http://localhost:3000/api/v1/health
npm run db:start
curl.exe -i http://localhost:3000/api/v1/health
```

`docker compose stop` dừng bốn service, giữ volume MQTT và stack Supabase riêng.
Phần hướng dẫn hạ tầng plaintext/credential tự động cũ phía dưới là lịch sử,
không áp dụng cho Compose TLS của bước 0.2.

## Bước 0.1 — API

API dùng `@nestjs/config`, đọc `.env` tại gốc workspace (`D:/DoAnTotNghiep/.env`)
khi chạy các script npm trong tài liệu này. Biến môi trường của tiến trình được ưu tiên,
nên có thể truyền `DATABASE_URL` riêng cho integration test. `DATABASE_URL` bắt buộc;
`PORT` mặc định 3000, không được dùng 54321–54324.

Từ gốc workspace, sao chép `.env.example` thành `.env`, rồi chạy:

```powershell
npm run lint
npm test
npm run build
npm start
```

`npm test` gồm unit test env và integration test HTTP với PostgreSQL thật qua
`DATABASE_URL`; cần Supabase local đang chạy. Test chỉ chạy `select 1`, không tạo bảng.
`GET http://localhost:3000/api/v1/health` trả HTTP 200 với
`{"status":"ok","db":"ok"}` hoặc `{"status":"ok","db":"error"}`.
API tiếp tục chạy khi DB mất kết nối và kiểm tra lại DB trong từng request.

Khung domain hiện gồm `shipments`, `trips`, `devices`; chưa có logic nghiệp vụ.
Module DB xuất token `DATABASE` (Kysely), đóng pool khi ứng dụng shutdown.
API hiện dùng `apps/api/src/app.ts`, không dùng bootstrap hạ tầng cũ bên dưới.
Các hướng dẫn `/health/live`, `/health/ready`, OpenAPI bên dưới chỉ mô tả khung cũ;
ingest/worker được giữ nguyên ngoài phạm vi bước 0.1.

Thư mục này dành riêng cho backend, tách khỏi frontend web tại `../coldtrack-web/`.

Trạng thái: đã cài dependency và tạo khung hạ tầng API, ingest, worker. Chưa triển khai nghiệp vụ, Auth/RLS của ứng dụng, schema lô/chuyến hoặc pipeline telemetry/outbox.

Thiết kế và ERD: [BE-SYSTEM-DESIGN.md](../docs/BE-SYSTEM-DESIGN.md).

## Công nghệ

- NestJS API ghi nghiệp vụ.
- MQTT ingest và worker chạy ngoài Supabase.
- Kysely truy vấn database; Supabase CLI quản lý migration duy nhất.
- Supabase Auth, Database, Storage, Realtime và RLS.
- Demo gồm 4 xe mô phỏng và 1 xe gắn thiết bị thật.

NestJS 12, TypeScript, Kysely + pg, MQTT.js, Supabase SDK, JOSE, Zod, Helmet và OpenAPI. Supabase CLI được cài local qua npm; phiên bản khóa trong package-lock.json. Không cần cài Nest/Supabase global.

## Cấu trúc

```text
coldtrack-be/
├── apps/api/src/          # HTTP API, mặc định 3000
├── apps/ingest/src/       # Tiến trình ingest riêng, health trên 3001
├── apps/worker/src/       # Tiến trình worker riêng, health trên 3002
├── libs/platform/        # Cấu hình, DB/MQTT resources, health và bootstrap chung
├── infra/mosquitto/      # Broker, ACL và credential local không commit
├── scripts/              # Cấp credential local và kiểm tra hạ tầng
├── supabase/             # Cấu hình local; migration SQL ứng dụng sẽ đặt tại đây
├── .env.example          # Tên biến môi trường, không chứa secret thật
└── compose.yaml          # Mosquitto local
```

## Chuẩn bị môi trường local

Cần Node.js >=22.12, npm và Docker Desktop với Linux containers đang chạy. Chạy từ thư mục `coldtrack-be`:

```powershell
npm.cmd ci
npm.cmd run db:start
npm.cmd run local:configure
npm.cmd run mqtt:up
npm.cmd run build
npm.cmd run check:local
```

`db:start` chạy bộ cần thiết gồm Database, Auth, Storage, Realtime, Data API và email local; bỏ Studio/metadata/analytics/Edge Runtime để giảm tài nguyên. Lần đầu tải image Supabase; thông tin kết nối lấy từ CLI, không cần tài khoản Supabase cloud. Chưa liên kết project cloud hoặc đẩy migration lên dịch vụ ngoài. Studio đã tải nhưng không vượt health check khi khởi động đầy đủ trên máy này; nếu cần thử lại bộ đầy đủ, dừng stack rồi chạy `npm.cmd run db:start:full`.

`local:configure` chỉ dành stack mặc định tại 127.0.0.1:54321/54322. Lệnh tạo `.env`, ba DB login riêng cho API/ingest/worker và password hash Mosquitto. DB login chưa có quyền nghiệp vụ; các quyền bảng/function sẽ được cấp bằng migration sau. Script chỉ bootstrap credential local, không quản lý schema ứng dụng và không in secret.

Credential thiết bị thử `TB-0001` nằm trong `infra/mosquitto/device.env` đã được ignore. `.env`, password file, log CLI và credential thiết bị không đưa vào Git/frontend. Chạy lại `local:configure` sau reset DB nếu cần.

Broker local dùng MQTT không TLS trên cổng **chỉ bind 127.0.0.1:1883**, có username/password và ACL. Đây là chế độ phát triển trên máy; không mở broker này cho ESP32 qua LAN/Internet. Khi tích hợp phần cứng cần listener TLS, CA và credential riêng. Mặc định khung code từ chối MQTT plaintext ngoài loopback hoặc trong production.

Mosquitto `acl_file` bảo vệ việc publish/nhận dữ liệu. Broker có thể chấp nhận SUBSCRIBE topic khác nhưng không giao bản tin nếu thiếu quyền đọc; kiểm tra local xác minh không nhận được dữ liệu topic thiết bị khác. Nếu cần từ chối ngay yêu cầu SUBSCRIBE, bổ sung plugin hỗ trợ ACL subscription khi tích hợp thiết bị; chưa tuyên bố đã có cơ chế này trong khung local.

## Chạy các tiến trình

Mở ba terminal tại `coldtrack-be/`:

```powershell
npm.cmd run dev:api
```

```powershell
npm.cmd run dev:ingest
```

```powershell
npm.cmd run dev:worker
```

- API: http://127.0.0.1:3000/health/live
- OpenAPI: http://127.0.0.1:3000/api/docs (chỉ development)
- Ingest: http://127.0.0.1:3001/health/live
- Worker: http://127.0.0.1:3002/health/live
- Supabase Studio: không chạy trong cấu hình tối giản; khi chạy bộ đầy đủ, dùng http://127.0.0.1:54323.
- Mỗi tiến trình có `/health/ready`: 200 khi dependency cần thiết đã kết nối; 503 nếu thiếu cấu hình hoặc mất kết nối. Readiness chỉ kiểm tra hạ tầng, chưa khẳng định nghiệp vụ đã hoàn thiện.

Ingest/worker hiện kết nối broker nhưng **chưa subscribe telemetry, ACK dữ liệu SD hoặc publish lệnh**. Không ACK trước khi pipeline lưu DB được triển khai. Chưa có API nghiệp vụ và simulator; đây là khung để tiếp tục các giai đoạn đã duyệt.

## Kiểm tra và migration

```powershell
npm.cmd run typecheck
npm.cmd run build
npm.cmd run format:check
npm.cmd run check:local
npm.cmd run db:migration -- ten_migration
```

`check:local` kiểm tra ba tiến trình trên cổng thử 3300–3302, readiness DB/MQTT, OpenAPI và ACL thiết bị. Không tạo lô, tài khoản khách hoặc gửi lệnh tới phần cứng.

Supabase CLI là công cụ migration duy nhất. Không dùng Kysely migrator hoặc hệ migration ORM khác. Chưa có migration nghiệp vụ ở giai đoạn cài đặt.

Tắt dịch vụ local: `npm.cmd run mqtt:down` và `npm.cmd run db:stop`. Các lệnh này không chủ động xóa volume dữ liệu. `db:reset` là lệnh xóa và dựng lại database local, chỉ dùng khi cần reset môi trường phát triển.

## Bước 3.2 — Boot, latest state và phiên kết nối

Hai migration duy nhất của bước này là `20261129102348_device_boots.sql`
và `20261129102408_latest_session_seq.sql`. `device_sessions` dành cho các
đoạn dữ liệu/chuyến, không dùng để quản lý vòng đời boot.

Status dùng hợp đồng sau (online bắt buộc có `session_seq`):

```json
{"schema_version":1,"device_code":"SIM-01","state":"online","boot_id":"<uuid>","connection_id":"<uuid>","connection_boot_id":"<uuid>","session_seq":1}
```

Thiết bị phải lưu bền vững `session_seq`, tăng trước mỗi kết nối thành công,
không reset khi reboot. Online có session nhỏ hơn hoặc bằng session đã nhận
bị bỏ qua hoàn toàn. Offline chỉ đổi trạng thái nếu connection_id trùng kết nối
hiện tại. Status không làm mới `last_received_at` hay `last_fresh_sample_at`.
Firmware và simulator hiện chưa được nâng cấp theo hợp đồng này.

Boot đầu tiên được mở từ mẫu live đầu tiên. Boot tiếp theo cần online hợp lệ
của kết nối hiện tại; việc thay boot diễn ra khi nhận mẫu live tương ứng.
Boot ended không được mở lại. Backfill không chuyển boot hoặc đổi các giá trị
cảm biến hiện tại. Mẫu live không có online xác nhận được lưu lịch sử và ghi
log `unconfirmed_boot` để điều tra.

Telemetry được ghi trước khi cập nhật latest trong cùng transaction. Dòng
thiết bị bảo vệ việc tạo latest lần đầu; latest và boot được khóa FOR UPDATE.
Trong cùng boot, chỉ sequence lớn hơn được cập nhật các giá trị hiện tại.
Trùng message_id/nội dung được ACK lại; sequence đã tồn tại với message_id
khác bị log `sequence_conflict`, không ghi và không ACK. Freshness dùng giờ đo
của mẫu live, time_quality good, được chấp nhận vào latest; không lấy giờ nhận
thay giờ đo. Mọi telemetry mới được lưu cập nhật last_received_at trên latest
đã tồn tại; backfill trước mẫu live/status đầu tiên chỉ được lưu lịch sử.

Chạy `npm.cmd run test:latest-state` để reset 15 migration, seed/provision,
đồng bộ và restart Mosquitto rồi chạy suite PostgreSQL/MQTT TLS thật.
Suite đồng thời dùng các ingest instance và DB connection độc lập để kiểm tra
khóa transaction; các kịch bản còn lại gửi qua Mosquitto tới ingest process.
Chưa có stale 60 giây, mất tín hiệu 300 giây, gán chuyến, cảnh báo hay rollup.


## Bước 3.3 — Phân đoạn chuyến và gán telemetry

Bước này giữ nguyên 15 migration. Depart yêu cầu boot active trong device_boots,
tạo một device_sessions có started_at bằng chính departed_at; start_monotonic_ms
lấy theo sequence lớn nhất của mẫu live thuộc boot đó, hoặc null nếu chưa có.
Complete đóng phân đoạn còn mở của chuyến với cùng mốc completed_at; phân đoạn
đã đóng khi đổi boot được giữ nguyên. Không tạo phân đoạn trước depart.

Ingest ghi telemetry, cập nhật latest rồi tìm phân đoạn dưới khóa FOR UPDATE,
cùng transaction. Chỉ gán trip_id/session_id khi đúng device, boot và đúng một
phân đoạn chứa measured_at_device trong [started_at, ended_at). Giờ đo null
không được gán; phân đoạn chồng lấn được log overlapping_trip_segments và để
trip_id null. Backfill dùng cùng quy tắc theo giờ đo, không theo chuyến hiện tại.
Dedup vẫn bỏ qua các cột dẫn xuất trip_id/session_id khi so nội dung gốc.

Boot thay thế đóng phân đoạn mở của boot cũ tại received_at phía server của mẫu
live đầu tiên được chấp nhận cho boot mới, ghi boot_changed_during_trip. Không
tạo phân đoạn mới: chuyến vẫn in_transit nhưng mẫu boot mới để trip_id null.
Complete/đổi boot cũng bỏ gán các mẫu đã nhận sớm có giờ đo nằm sau ranh giới
đóng vừa xác định; không thay đổi latest để thực hiện việc này.

Các API trip/config/relay thống nhất khóa shipment -> device -> trip, sau đó
khóa phân đoạn. Điều này tránh vòng chờ giữa khóa thiết bị của ingest và kiểm
tra FK telemetry.trip_id. Không đổi quyền, topic hoặc hợp đồng sync-ack.

Chạy npm.cmd run test:trip-segments: reset 15 migration, seed/provision,
đồng bộ và restart Mosquitto rồi chạy PostgreSQL/Auth/MQTT TLS thật. Suite có
20 lần đua giữa hai complete và một mẫu MQTT, kiểm tra ranh giới microsecond,
phân đoạn nhiều chuyến/boot, backfill và vòng chờ khóa với API cấu hình.
Chưa có engine cảnh báo và rollup; boot mới giữa chuyến chưa được gán chuyến.

## Bước 3.4 — Engine cảnh báo

Migration mới duy nhất: `20261129150828_alert_engine_state.sql` (migration 16).
Bảng nội bộ bật RLS, không policy, không cấp quyền anon/authenticated.
Ngoài các mốc bộ đếm, bảng giữ cursor telemetry và phiên bản cấu hình để không
phát lại event sau restart hoặc nối bộ đếm qua lần thay cấu hình.

Worker chạy publisher và engine trong cùng process. Engine quét ngay khi khởi
động, sau đó mỗi 15 giây, chỉ xử lý chuyến in_transit. Các worker dùng khóa
FOR NO KEY UPDATE SKIP LOCKED trên chuyến và FOR UPDATE trên state/alert;
alert, event, audit và cursor cùng commit hoặc rollback. Engine không tạo lệnh
thiết bị, không sửa ingest, latest state, phân đoạn chuyến hay API 2.8.

Temp high/low và cửa cần 120 giây bằng chứng liên tục. Khoảng giữa mẫu tối đa
30 giây cho thiết bị thật, 60 giây cho mô phỏng (devices.is_simulated); vượt
mốc này hoặc mẫu không hợp lệ đặt lại chuỗi. Nhiệt ngoài [-30,10] không dùng
đánh giá nhiệt. Cấu hình nhiệt lấy phiên bản mới nhất có status approved/sent
của đúng chuyến và thiết bị; không có cấu hình thì bỏ đánh giá nhiệt.

Chỉ temp="ok"/door="ok" (không phân biệt hoa thường) mới được tính cho cảm
biến tương ứng. Khóa vắng mặt, sensor_status null/{}, giá trị khác "ok" hoặc
không phải chuỗi đều không chứng minh chất lượng, đặt lại bộ đếm tương ứng.
Lỗi temp không ảnh hưởng bộ đếm cửa và ngược lại; humidity/gps không tạo rule.
Lỗi cảm biến kéo dài không tạo cảnh báo riêng. Firmware phải gửi sensor_status
đầy đủ; kiểm tra hợp đồng này ở F3.

Kết nối độc lập chất lượng cảm biến: mọi mẫu live, time_quality good và có giờ
đo được tính vào alert_engine_state.last_fresh_at. Đọc theo device_id, kể cả
trip_id null sau đổi boot. Quá 300 giây từ mẫu cuối (hoặc departed_at nếu chưa
có mẫu) mở connection_lost; mẫu live tươi đầu tiên ghi recovered_at. Backfill
không cập nhật freshness kết nối hoặc tạo cảnh báo realtime.

Phục hồi nhiệt cần 120 giây trong [min+0.5,max-0.5]; cửa cần 120 giây đóng.
Engine ghi recovered_at nhưng giữ nguyên status open/acknowledged. Vi phạm
liên tục không phát recurred lặp mỗi tick. Một chuỗi vi phạm mới đủ 120 giây
trước khi admin resolve dùng lại dòng cũ, xóa recovered_at nếu có và ghi
recurred. Sau resolve, chuỗi mới tạo dòng open mới với event opened.
Mọi mở/phục hồi/tái diễn có event và audit actor_id null; các thay đổi tăng
version để API 2.8 tiếp tục kiểm tra optimistic concurrency.

Chạy `npm.cmd run test:alert-engine` để chuẩn bị 16 migration, seed/provision,
Mosquitto TLS và chạy worker thật. Telemetry test chèn SQL với giờ đo kiểm
soát; không mock DB/MQTT và không gửi lệnh tới thiết bị thật. Suite gồm p2-p7,
20 lần chạy hai worker, restart, API acknowledge/resolve, cadence 15 giây,
biên microsecond và rollback khi ghi event lỗi.

Giới hạn: chưa triển khai luồng realtime 3.8, rollup hoặc đánh giá chuyến.
Chu kỳ lấy từ cờ mô phỏng là giả định cấu hình, không tự suy từ lưu lượng.
Mẫu live đến muộn hơn timeline đã xử lý không làm lùi bộ đếm; phân tích lịch
sử backfill thuộc bước sau. Ingest.last_fresh_sample_at giữ nguyên quy tắc 3.2.

## Bước 3.5 — Rollup phút

Worker chạy rollup ngay khi khởi động và mỗi 60 giây. Chỉ xử lý chuyến
in_transit/completed và các phút đã kết thúc: minute_utc + 60 giây không vượt
quá đầu phút hiện tại theo now() của transaction. Chuyến dùng departed_at và
completed_at; in_transit chỉ tính đến đầu phút hiện tại. Không có migration,
index, API đọc rollup riêng, retention hay đánh giá chuyến mới ở bước này.

Mọi MỐC thời gian được floor xuống giây nguyên trước khi so sánh hoặc tính
khoảng: đầu/cuối phút, đầu/cuối chuyến, issued_at của cấu hình, giờ đo và giờ
mẫu kế tiếp. Sai số floor tối đa một giây mỗi mốc. Từ các mốc này, window là
phần phút thuộc chuyến/cấu hình, covered là độ dài hợp khoảng phủ, missing là
window - covered; luôn covered + missing = window. Test bắt buộc kiểm tra
cửa sổ thô 20,7 giây, phủ thô 15,4 giây thành 20 / 15 / 5.

Mẫu nguồn phủ [t,min(t+P,t_next,ended_at)), P=15 giây thật/30 giây mô phỏng.
t_next thuộc cùng device/boot, kể cả mẫu kế tiếp lỗi hoặc backfill. Khoảng
phủ được cắt theo phút/chuyến/cấu hình; các khoảng chồng nhau được hợp trước
khi cộng. Truy vấn có lookback 30 giây để lấy phần phủ từ trước cửa sổ.
Không dùng received_at thay measured_at_device; mẫu không có giờ đo không
được đưa vào phút nào.

sample_count chỉ đếm mẫu có giờ đo rơi trong cửa sổ. Mẫu hợp lệ cho nhiệt/ẩm
có time_quality good, không backfill và sensor_status.temp là chuỗi ok
(không phân biệt hoa thường). Chỉ các mẫu này đóng góp valid_sample_count,
min/max/avg nhiệt và avg ẩm. Mẫu không hợp lệ vẫn tăng sample_count.
Backfill làm phút được tính lại từ tập mẫu hiện có, không cộng dồn, nhưng
không được nâng thành mẫu hợp lệ. Mẫu lỗi kế tiếp có thể cắt ngắn khoảng phủ
của mẫu cũ. Cửa dùng điều kiện chất lượng riêng với sensor_status.door=ok,
không backfill và door_open=true.

sample_count=0 không đồng nghĩa covered=0: mẫu :55, P=15 phủ 5 giây ở phút
đầu và 10 giây ở phút sau, dù phút sau chưa có mẫu. Nhiệt/ẩm vẫn null nếu
không có mẫu hợp lệ rơi trong phút sau. Mẫu kế tiếp lỗi lúc :20 không kéo dài
phần phủ từ :55; nếu mẫu lúc :20 hợp lệ thì nó đóng góp khoảng phủ riêng.

Cấu hình lấy theo đúng thiết bị/chuyến, status approved/sent/applied và
issued_at không sau mốc xét, ưu tiên config_version_no lớn nhất. Mốc đổi
cấu hình chia cửa sổ: đổi ở giây 20 tạo window 20 và 40, các mẫu được đếm
vào cấu hình tại giờ đo của chúng. Không có cấu hình dùng key null.

Mỗi chuyến được tính bằng một statement snapshot và upsert theo unique
NULLS NOT DISTINCT. Các khóa rollup cũ không còn thuộc kết quả (ví dụ null
được thay bằng cấu hình đến muộn) được dọn cùng transaction. Chỉ dọn dữ liệu
rollup dẫn xuất; tuyệt đối không ghi/xóa telemetry_readings. Khóa KEY SHARE
trên chuyến tương thích với alert engine; advisory lock riêng tuần tự hóa
hai rollup worker. Không sửa alert engine, ingest/latest/phân đoạn hay API.

Chạy npm.cmd run test:rollup để reset đủ 17 migration, seed/provision,
restart broker và chạy worker thật. Suite có C1-C4, 20 lần chạy cùng alert
engine, kiểm tra checksum nội dung telemetry trước/sau, idempotence, khóa
config null và nhịp quét 60 giây thật. Giới hạn: chưa retention, chưa có API
đọc rollup riêng; chu kỳ lấy từ is_simulated.

### Đánh giá chuyến (3.6)

Worker đánh giá ngay khi khởi động và mỗi 60 giây, chỉ lấy chuyến completed
có result null/pending_evaluation. Admin gọi POST /api/v1/trips/:id/evaluate
với quyền trips.evaluate, Idempotency-Key và body {"version": trips.version}.
Driver/customer bị từ chối. Migration 17 là ngoại lệ đã duyệt của bước 3.6,
chỉ thêm quyền này cho admin; không thay quyền driver/customer.

Worker và API dùng chung libs/trip-evaluation.ts. Khóa NO KEY UPDATE trên
chuyến tuần tự hóa đánh giá; result, evaluation_version, evaluation_details
và audit cùng transaction. Mỗi lần đánh giá tăng evaluation_version, không
tăng trips.version. Worker không tự đánh giá lại kết quả pass/fail cuối;
admin có thể đánh giá lại. Fail được giữ vĩnh viễn, pass có thể thành fail.

Pool của process worker có 5 kết nối: bốn job và transaction ghi attempt
riêng của publisher. Publisher khóa device bằng NO KEY UPDATE để vẫn chặn
cập nhật API nhưng không chặn KEY SHARE do khóa ngoại của alert engine;
tránh deadlock khi hai job đi qua nhiều thiết bị theo thứ tự khác nhau.

Ưu tiên: cảnh báo temp_high/temp_low/door_open bất kỳ trạng thái nào → fail;
không rollup hoặc không mẫu hợp lệ → insufficient_data; sau đó xét gap >300,
coverage <95%, thiếu mẫu cuối 60 giây, rồi mới pass. config_present chỉ là
cờ có cấu hình approved/sent/applied của chuyến, không chặn pass.

Coverage lấy tổng covered_seconds từ mọi dòng rollup của chuyến. Thời lượng
là floor(completed_at) − floor(departed_at), cùng quy tắc 3.5; sai số floor
tối đa một giây mỗi mốc. Gap gồm đầu chuyến đến mẫu đầu, giữa các mẫu và mẫu
cuối đến cuối chuyến, không trừ P; các mốc được floor trước phép trừ.
Mẫu xét gap/cuối cần time_quality good, measured_at_device trong [departed_at,
completed_at), đúng device/trip; bao gồm backfill đã gán chuyến, không thêm
điều kiện sensor_status cho phép kiểm tra thời gian này.

Backfill có thể bổ sung bằng chứng gap/mẫu cuối để pending thành pass;
coverage vẫn theo rollup 3.5 (không nâng backfill thành mẫu live hợp lệ).
evaluation_details lưu cả covered_seconds/window_seconds và các tên bổ sung
covered_total/duration_seconds, cùng coverage_percent, largest_gap_seconds,
has_final_fresh_sample, config_present, alert_types_considered và reason.

Chạy npm.cmd run test:trip-evaluation với PostgreSQL/Auth/API/worker thật;
fixture SQL là dữ liệu mô phỏng, không phải bằng chứng thiết bị thật. Test
bao gồm quyền, idempotence migration/API, 20 lượt đồng thời và chu kỳ 60 giây.
Giới hạn: ngưỡng 95%/300 giây là lựa chọn đồ án; chưa có API đọc đánh giá riêng,
chưa realtime; không phân tích backfill để tự tạo cảnh báo lịch sử ở bước này.
# Simulator (3.7)

Simulator chỉ nhận SIM-01 đến SIM-04 và TLS MQTT. Chạy bốn process riêng:
`docker compose up -d --build simulator simulator-02 simulator-03 simulator-04`.
Mỗi service chỉ dùng env_file của thiết bị tương ứng, CA chỉ đọc và volume
simulator-01/02/03/04 riêng tại /data. Volume giữ session_seq, cấu hình và ACK
qua restart/recreate container; không xóa volume khi muốn giữ phiên thiết bị.
Không kết nối hoặc phát lệnh vào nhánh CT-001.

Lệnh host `npm run dev:simulator` cần DEVICE_CODE, DEVICE_PASSWORD, MQTT_URL,
MQTT_CA_FILE và tùy chọn SIMULATOR_DATA_DIR (mặc định simulator-data, đã ignore).
Không đưa các file dữ liệu này vào secrets hay Git. Không chạy hai process
cùng thiết bị trên cùng thư mục dữ liệu. Default phát mẫu 30 giây, kiểm tra
điều khiển mỗi 100ms độc lập việc kết nối/publish, reconnect backoff 1..30 giây.

Journal là WAL append-only fsync trước publish, lưu nguyên chuỗi JSON đầy đủ.
is_backfill được chốt khi tạo mẫu: offline=true, online=false. Retry dùng đúng
byte đã lưu kể cả khi live bị mất sync-ack; không đổi is_backfill sau reconnect.
Chỉ sync-ack đúng device/kind/message_id mới tạo tombstone xác nhận; MQTT PUBACK
không xóa mẫu. Tombstone giữ trên đĩa, pending chỉ gồm bản ghi chưa xác nhận;
chưa có compaction/retention. File hỏng làm startup thất bại, không giả dữ liệu mới.

Session_seq tăng và ghi bền sau mỗi kết nối thành công, trước online. Mỗi lần
kết nối có connection_id mới và Last Will offline riêng. Reboot tạo boot mới,
sequence bắt đầu lại, giữ session_seq/config/ACK; về auto và guard 45 giây.
Config và ACK được ghi bằng file tạm + fsync + rename trước khi gửi ACK.

K1–K10 nằm trong apps/simulator/scenarios, mỗi file có seed cố định, timeline
và kỳ vọng. Scenario runner nhận clock và adapter gửi lệnh; integration dùng
API thật cho budget K5/K6 và MQTT thật cho các lệnh điều khiển được ghi fixture
SQL. Clock ảo tăng theo bước một giây cho điều khiển; clock máy chủ không bị sửa.
K7 dùng giờ đo cũ có kiểm soát trên thiết bị chưa có mẫu tươi để kiểm tra mất tín
hiệu với worker thật, không đổi đồng hồ DB. Fixture SQL không phải dữ liệu thật.

`npm run test:simulator` reset 17 migration, seed/provision/sync/restart broker,
khởi động ingest/worker/API thật rồi chạy K1–K10 và các kiểm tra journal/ACK/TLS.
`test/simulator.test.ts` dùng clock ảo để kiểm tra từng module. Integration có
ca đồng hồ thật đo guard 45 giây và hạn nhận 30 giây, dung sai ±2 giây.

Giới hạn: đây là mô hình nhiệt/firmware giả lập, relay_state không chứng minh
máy nén vật lý. Simulator và clock ảo tuyệt đối không thay nghiệm thu F4.

