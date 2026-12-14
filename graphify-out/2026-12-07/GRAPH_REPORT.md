# Graph Report - DoAnTotNghiep  (2026-12-07)

## Corpus Check
- 312 files · ~207,888 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 28 file(s) not represented in the graph (top: (none) 9, .css 7, .example 5)

## Summary
- 2465 nodes · 6004 edges · 159 communities (124 shown, 35 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 188 edges (avg confidence: 0.9)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `2c925bc4`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- .resolve
- ShipmentPages.tsx
- BE-0: Đặc tả thiết kế backend ColdTrack
- Status Badges Content
- ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.4
- ColdTrack Backend
- Product Interface Rules
- shipments-api.integration.test.ts
- App.tsx
- Driver Implementation Handoff
- ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.3
- realtime.integration.test.ts
- Frontend TypeScript Configuration
- AlertEngine
- Customer Implementation Handoff
- Node TypeScript Configuration
- Authentication Implementation Handoff
- Landing Implementation Handoff
- Admin Implementation Handoff
- Screen Role Mapping
- mqtt-local.ts
- worker/src/main.ts
- pending
- publisher.integration.test.ts
- Project Setup Guide
- .create
- GuardFixtureController
- alert-engine.ts
- temperature-configs.integration.test.ts
- .create
- React Lint Rules
- customerTypes.ts
- Demo Environment Flags
- Cold Chain Architecture
- AuthPages.tsx
- online
- BE-0: Đặc tả thiết kế backend ColdTrack
- MutationDto
- TripEvaluation
- data.ts
- schema.ts
- ApiRequest
- Publisher
- Run
- HealthController
- driverTypes.ts
- Graphify Navigation Rules
- HTML Document Shell
- coldtrack-be/package.json
- TypeScript Project References
- mqtt-credentials.integration.test.ts
- DB
- AdminUI.tsx
- 11. Bổ sung thiết kế để triển khai
- adminService.ts
- services
- x-app
- mosquitto-test
- environment
- dependencies
- mosquitto
- 5. Hợp đồng MQTT
- ingest
- Kiểm thử siêu âm và relay offline — 2026-12-05
- @playwright/test
- ref_jest_globals
- ColdTrack — Thiết kế backend MVP để duyệt
- trip-evaluation.integration.test.ts
- ColdTrack
- ApiError
- mqtt-client.ts
- UpdateProfileDto
- 2. Tài khoản, hồ sơ và quyền
- 5. Thời gian, ingest và SD
- trip-segments.integration.test.ts
- shipments-api.integration.test.ts
- schemas.ts
- Luồng hoạt động hiện tại của firmware
- bootstrap.ts
- AccountsService
- ingest/src/main.ts
- Ingest
- trips-api.integration.test.ts
- NguoiDung
- 2026-12-06-mqtt-test-temp.md
- dependencies
- mqtt_periodic.cpp
- approved
- adminTypes.ts
- scripts
- Reading
- mosquitto
- rollup.integration.test.ts
- main.cpp
- check-ui-fixes.mjs
- AlertLevel
- Lightning Favicon Asset
- Reusable Icon Sprite
- Layered Hero Illustration
- React Branding Asset
- Vite Branding Asset
- scripts
- 11. Bổ sung thiết kế để triển khai
- compilerOptions
- Thử Wi-Fi riêng — 2026-12-05
- relay-commands.integration.test.ts
- Các bước
- api
- BE-1-BE-3-implementation-plan.md
- @nestjs/common
- tsconfig.build.json
- .prettierrc.json
- tsconfig.test.json
- scripts
- TemperatureSample
- Config
- netTask
- 5. Hợp đồng MQTT
- simulator
- DatabaseLifecycle
- ApprovalPage.tsx
- volumes
- ref_node_fs
- AdminService
- check-timestamp.mjs
- 11. Bổ sung thiết kế để triển khai
- coldtrack-web/package.json
- DemoState
- onMessage
- 2026-12-05-wifi-test.md
- 2026-12-05-real-device-provisioning.md
- gen-certs.sh script
- test-tls.sh
- mqtt_temperature/check-schema.mjs
- mqtt_test.cpp
- vite.config.ts
- Badge.tsx
- zod
- mqtt_test_protocol.h
- MQTT test implementation plan
- Các hàm trong main.cpp
- wifi_test.cpp
- environment
- api/src/main.ts
- seed-demo.ts
- Cold-chain ESP32 firmware (phần 1: ESP32 + MQTT)
- ProofUploadInterceptor
- ingest

## God Nodes (most connected - your core abstractions)
1. `scripts` - 53 edges
2. `ApiError` - 49 edges
3. `ApiRequest` - 49 edges
4. `react` - 49 edges
5. `App()` - 43 edges
6. `pg` - 43 edges
7. `@nestjs/common` - 42 edges
8. `RequirePermission()` - 41 edges
9. `StatePanel()` - 40 edges
10. `numberVi()` - 39 edges

## Surprising Connections (you probably didn't know these)
- `5.1 Topic` --references--> `online()`  [INFERRED]
  BE-0-backend-spec-review.md → coldtrack-be/test/trip-segments.integration.test.ts
- `5.1 Topic` --references--> `online()`  [INFERRED]
  BE-0-backend-spec-v0.4.md → coldtrack-be/test/trip-segments.integration.test.ts
- `11.1 Quy ước dữ liệu và giao dịch` --references--> `approved()`  [INFERRED]
  BE-0-backend-spec-review.md → coldtrack-be/test/shipments-api.integration.test.ts
- `11.2 Hợp đồng HTTP API tối thiểu` --references--> `approved()`  [INFERRED]
  BE-0-backend-spec-review.md → coldtrack-be/test/shipments-api.integration.test.ts
- `11.1 Quy ước dữ liệu và giao dịch` --references--> `approved()`  [INFERRED]
  BE-0-backend-spec-v0.3.md → coldtrack-be/test/shipments-api.integration.test.ts

## Import Cycles
- None detected.

## Communities (159 total, 35 thin omitted)

### Community 0 - ".resolve"
Cohesion: 0.13
Nodes (4): AlertsController, NotificationsController, AlertsService, scan()

### Community 1 - "ShipmentPages.tsx"
Cohesion: 0.23
Nodes (45): Chart(), DataTable(), Filters(), KeyValues(), PageHeading(), SearchBox(), SelectFilter(), StatePanel() (+37 more)

### Community 2 - "BE-0: Đặc tả thiết kế backend ColdTrack"
Cohesion: 0.15
Nodes (13): 0. Giả định và giá trị khởi đầu, 10. Chờ xác nhận, 12. Quyết định chờ chủ đồ án, 13. Đối chiếu rà soát, 14. Nghiệm thu bổ sung v0.4, 1. Kiến trúc và ranh giới truy cập, 2. ERD, 4. Ma trận quyền (+5 more)

### Community 3 - "Status Badges Content"
Cohesion: 0.05
Nodes (69): @testing-library/react@^16.3.3, anonymousUser, AuthContext, AuthContextType, AuthProvider(), open(), allowedPaths, postLoginDestination() (+61 more)

### Community 4 - "ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.4"
Cohesion: 0.06
Nodes (32): 1. Phạm vi và thông số, 2. Kiến trúc và phân quyền, 3. Schema tối thiểu, 4.1 Dải nhiệt, 4.2 Relay tay, 4.3 Telemetry và giờ, 4. MQTT và firmware, 5. API BE-2 và tổng tắt tay (+24 more)

### Community 5 - "ColdTrack Backend"
Cohesion: 0.07
Nodes (27): Bước 0.1 — API, Bước 0.2 — Docker Compose TLS, Bước 1.1 — Baseline tài khoản, Bước 1.2 — Xe, thiết bị và phân công, Bước 1.3 — Lô, chuyến, giao nhận và phiên thiết bị, Bước 1.8 — Seed demo và kiểu Kysely, Bước 1.9 — MQTT TLS, Bước 2.1 — Guard API (+19 more)

### Community 6 - "Product Interface Rules"
Cohesion: 0.07
Nodes (8): Badge, ColdTrack Web: Quy tắc nghiệp vụ và từ vựng, Drawer, Header, Modal, Sidebar, StatCard, Table

### Community 7 - "shipments-api.integration.test.ts"
Cohesion: 0.21
Nodes (7): AssignShipmentDto, CreateShipmentDto, RejectShipmentDto, ShipmentVersionDto, UpdateShipmentDto, Principal, Shipment

### Community 8 - "App.tsx"
Cohesion: 0.15
Nodes (30): App(), HomeRedirect(), OverviewAlias(), useAuth(), ForbiddenPage(), GuestRoute(), NotFoundPage(), ProtectedRoute() (+22 more)

### Community 9 - "Driver Implementation Handoff"
Cohesion: 0.09
Nodes (8): B4 — Tài xế ColdTrack Web, datChuan, DRIVER_HISTORY_OWNERS, DRIVER_RESOURCE_IDS, DriverProvider, DriverRepository, DriverService, trangThaiNhietDo

### Community 10 - "ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.3"
Cohesion: 0.14
Nodes (14): BE-1 — Nền dữ liệu, quyền và môi trường, BE-2 — API nghiệp vụ, transaction và lệnh, BE-3 — Ingest, firmware contract, cảnh báo và demo đầu-cuối, C1. Mosquitto xác thực thế nào?, C2. Đồng bộ trạng thái máy nén, C3. Ingest chạy ở đâu, chi phí và rủi ro?, C4. Realtime: bảng, kênh và kết nối, C5. Công cụ truy vấn và chống lệch schema (+6 more)

### Community 11 - "realtime.integration.test.ts"
Cohesion: 0.18
Nodes (5): AlertsQueryDto, AlertVersionDto, NotificationsQueryDto, ReadNotificationDto, ResolveAlertDto

### Community 12 - "Frontend TypeScript Configuration"
Cohesion: 0.10
Nodes (19): compilerOptions, allowArbitraryExtensions, allowImportingTsExtensions, erasableSyntaxOnly, jsx, lib, module, moduleDetection (+11 more)

### Community 13 - "AlertEngine"
Cohesion: 0.27
Nodes (4): AlertEngine, micros(), sensorOk(), stamp()

### Community 14 - "Customer Implementation Handoff"
Cohesion: 0.11
Nodes (5): B3 — Khách hàng ColdTrack Web, CUSTOMER_HISTORY_OWNERS, CustomerProvider, CustomerService, ShipmentSummary

### Community 15 - "Node TypeScript Configuration"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection, noEmit, noFallthroughCasesInSwitch (+8 more)

### Community 16 - "Authentication Implementation Handoff"
Cohesion: 0.13
Nodes (8): AuthContext, AuthService, AuthContext, AuthError, AuthService, B1 — Xác thực ColdTrack Web, createMockAuthService, MOCK_USERS

### Community 17 - "Landing Implementation Handoff"
Cohesion: 0.13
Nodes (6): B0 — Landing ColdTrack và bổ sung chuyển hướng B1, customerMockConfig, GuestRoute, LandingService, Public tracking, customerMockConfig

### Community 18 - "Admin Implementation Handoff"
Cohesion: 0.13
Nodes (6): AdminProvider, AdminService, B2 — Điều phối ColdTrack Web, createMockAdminService, CSV, GPS

### Community 19 - "Screen Role Mapping"
Cohesion: 0.15
Nodes (6): AD-TongQuan, AUTH-DangNhap, Cold Chain Logistics Portal, ColdTrack Web: Ánh xạ màn hình Stitch, KH-LoHangCuaToi, TX-ChuyenHienTai

### Community 20 - "mqtt-local.ts"
Cohesion: 0.14
Nodes (29): derive, hashMosquittoCredential(), matchesMosquittoHash(), MOSQUITTO_HASH_ITERATIONS, parseRealProvisionArgs(), provisionDeviceCredential(), assertDeviceCode(), assertDeviceIdentity() (+21 more)

### Community 21 - "worker/src/main.ts"
Cohesion: 0.18
Nodes (7): engine, env, evaluation, pool, publisher, rollup, Rollup

### Community 22 - "pending"
Cohesion: 0.18
Nodes (10): 0. Giả định và giá trị khởi đầu, 10. Chờ xác nhận, 12. Phiếu rà soát của chủ đồ án, 1. Kiến trúc và ranh giới truy cập, 2. ERD, 4. Ma trận quyền, 6. State machines, 7. Quy tắc nghiệp vụ (+2 more)

### Community 23 - "publisher.integration.test.ts"
Cohesion: 0.05
Nodes (27): AlertsModule, ApiModule, configureApi(), ApiExceptionFilter, requestId(), IdempotencyInterceptor, MAX_PROOF_BYTES, PROOF_UPLOAD (+19 more)

### Community 24 - "Project Setup Guide"
Cohesion: 0.25
Nodes (6): Oxlint, React, React + TypeScript + Vite, SWC, TypeScript, Vite

### Community 25 - ".create"
Cohesion: 0.11
Nodes (3): CreateRelayCommandDto, RelayCommandsController, RelayCommandsService

### Community 27 - "alert-engine.ts"
Cohesion: 0.20
Nodes (9): Alert, Config, Log, Reading, Rule, rules, Stamp, State (+1 more)

### Community 28 - "temperature-configs.integration.test.ts"
Cohesion: 0.18
Nodes (8): TripsModule, account(), Config, ConfigTestModule, create(), Fixture, fixture(), request()

### Community 29 - ".create"
Cohesion: 0.12
Nodes (3): CreateTemperatureConfigDto, TemperatureConfigsController, TemperatureConfigsService

### Community 30 - "React Lint Rules"
Cohesion: 0.33
Nodes (5): plugins, rules, react/only-export-components, react/rules-of-hooks, $schema

### Community 31 - "customerTypes.ts"
Cohesion: 0.20
Nodes (13): CUSTOMER_HISTORY_OWNERS, input(), CustomerConfig, CustomerSettings, CustomerShipment, CustomerSource, CustomerTrip, emptyShipmentForm() (+5 more)

### Community 32 - "Demo Environment Flags"
Cohesion: 0.33
Nodes (6): VITE_DEMO, VITE_DEMO, VITE_DEMO, VITE_DEMO, VITE_DEMO, VITE_DEMO

### Community 33 - "Cold Chain Architecture"
Cohesion: 0.33
Nodes (6): Audit log, coi lại giao thức MQTT : mosquitto mqtt, ETA, GPS, MQTT, Proof of Delivery

### Community 34 - "AuthPages.tsx"
Cohesion: 0.15
Nodes (18): ResetRequest, AuthFormKind, AuthFormValues, PASSWORD_HELP, valid, validateAuthForm(), validatePassword(), AuthHeading() (+10 more)

### Community 35 - "online"
Cohesion: 0.29
Nodes (7): 5.1 Topic, 5.2 Payload telemetry, 5.3 Sync ACK, 5.4 Lệnh điều khiển, 5.5 Time-sync, 5.6 Quyền ACL (Mosquitto), 5. Hợp đồng MQTT

### Community 36 - "BE-0: Đặc tả thiết kế backend ColdTrack"
Cohesion: 0.15
Nodes (13): 0. Giả định và giá trị khởi đầu, 10. Chờ xác nhận, 12. Quyết định chờ chủ đồ án, 13. Đối chiếu rà soát, 14. Nghiệm thu bổ sung v0.3, 1. Kiến trúc và ranh giới truy cập, 2. ERD, 4. Ma trận quyền (+5 more)

### Community 38 - "TripEvaluation"
Cohesion: 0.17
Nodes (7): shutdown(), TripEvaluation, evaluateLockedTrip(), EvaluationQuery, Metrics, pool, worker

### Community 39 - "data.ts"
Cohesion: 0.15
Nodes (12): open(), ADMIN_MOCK_OPTIONS, MOCK_CANH_BAO, MOCK_LICH_SU, MOCK_LO_HANG, MOCK_NHAT_KY, MOCK_THONG_KE, MOCK_XE (+4 more)

### Community 40 - "schema.ts"
Cohesion: 0.05
Nodes (43): AccountAccess, AccountInvitations, AlertEngineState, AlertEvents, Alerts, AuditLogs, CustomerShipmentsView, CustomerTripsView (+35 more)

### Community 41 - "ApiRequest"
Cohesion: 0.18
Nodes (5): ShipmentsController, TripsController, RequirePermission(), ApiRequest, IDEMPOTENT

### Community 43 - "Run"
Cohesion: 0.13
Nodes (14): buildTelemetry(), Record, acknowledged, messageId, reportedMissing, sentAt, Run, attempts (+6 more)

### Community 45 - "driverTypes.ts"
Cohesion: 0.17
Nodes (17): MOCK_USERS, DRIVER_HISTORY_OWNERS, DRIVER_MOCK, DRIVER_RESOURCE_IDS, driverMockConfig(), driverRuntime(), initialDriverSettings(), adminService (+9 more)

### Community 46 - "Graphify Navigation Rules"
Cohesion: 0.67
Nodes (3): graphify, graphify query, graphify update

### Community 47 - "HTML Document Shell"
Cohesion: 0.67
Nodes (3): <!doctype html>, ColdTrack, Inter

### Community 48 - "coldtrack-be/package.json"
Cohesion: 0.08
Nodes (35): devDependencies, eslint@^10.15.0, @eslint/js@^10.0.1, jest@^30.5.2, kysely-codegen@0.20.0, prettier@3.10.1, supabase@3.1.0, tsx@4.23.15 (+27 more)

### Community 50 - "mqtt-credentials.integration.test.ts"
Cohesion: 0.14
Nodes (15): Đăng ký theo ứng dụng và tạo tài khoản, as(), ca, clients, db, delivered(), deniedWrite(), login() (+7 more)

### Community 52 - "AdminUI.tsx"
Cohesion: 0.20
Nodes (25): validateEmail(), ErrorNotice(), Panel(), SaveButton(), ThermalScale(), AuthButton(), AuthField(), AuthMessage() (+17 more)

### Community 53 - "11. Bổ sung thiết kế để triển khai"
Cohesion: 0.22
Nodes (9): 11.1 Quy ước dữ liệu và giao dịch, 11.2 Hợp đồng HTTP API tối thiểu, 11.4 Tính liên tục và vòng đời cảnh báo, 11.5 Lệnh, outbox và cấu hình hiệu lực, 11.6 Hoàn thành chuyến, độ phủ và bằng chứng giao nhận, 11.7 Đọc dữ liệu, RLS và bí mật, 11.8 Tổng hợp, dung lượng và tác vụ nền, 11.9 Nghiệm thu bổ sung (+1 more)

### Community 54 - "adminService.ts"
Cohesion: 0.24
Nodes (11): createAdminMockData(), customerMockConfig(), initialCustomerSettings(), createMockAdminService(), setup(), AdminError, vehicleIssue(), createCustomerService() (+3 more)

### Community 55 - "services"
Cohesion: 0.13
Nodes (14): name, services, simulator-02, simulator-03, simulator-04, env_file, extends, volumes (+6 more)

### Community 56 - "x-app"
Cohesion: 0.20
Nodes (10): depends_on, mosquitto, condition, depends_on, depends_on, x-app, depends_on, init (+2 more)

### Community 57 - "mosquitto-test"
Cohesion: 0.20
Nodes (10): command, image, networks, ports, profiles, volumes, networks, tls-test (+2 more)

### Community 58 - "environment"
Cohesion: 0.42
Nodes (9): DATABASE_URL, MQTT_CA_FILE, MQTT_URL, NODE_ENV, SIMULATOR_DATA_DIR, environment, environment, environment (+1 more)

### Community 59 - "dependencies"
Cohesion: 0.08
Nodes (24): dependencies, class-transformer@0.5.1, class-validator@0.15.1, dotenv@18.0.10, helmet@8.3.0, jose@6.2.17, kysely@0.29.8, mqtt@5.16.1 (+16 more)

### Community 60 - "mosquitto"
Cohesion: 0.40
Nodes (5): image, ports, restart, volumes, mosquitto

### Community 61 - "5. Hợp đồng MQTT"
Cohesion: 0.17
Nodes (12): 11.3 Thời gian, gửi bù và phân chuyến, 11.3 Thời gian, gửi bù và phân chuyến, 5.1 Topic, 5.2 Payload telemetry, 5.3 Sync ACK, 5.4 Lệnh điều khiển, 5.5 Time-sync, 5.6 Quyền ACL (Mosquitto) (+4 more)

### Community 62 - "ingest"
Cohesion: 0.24
Nodes (11): build, context, target, build, build, env_file, init, restart (+3 more)

### Community 63 - "Kiểm thử siêu âm và relay offline — 2026-12-05"
Cohesion: 0.11
Nodes (17): Bảng S2 chờ số liệu thật, Các mục còn cần xác nhận, Danh sách marker merge — chưa chọn phía, Ghi nhận trước khi làm, Kiểm thử siêu âm và relay offline — 2026-12-05, Kết quả S1–S7, Phát hiện từ kiểm tra tĩnh, Quy trình S1–S7: cách đo, tiêu chí đạt và điều kiện dừng (+9 more)

### Community 64 - "@playwright/test"
Cohesion: 0.14
Nodes (6): @playwright/test@^1.64.1, problems, problems, problems, problems, @playwright/test

### Community 65 - "ref_jest_globals"
Cohesion: 0.05
Nodes (21): AccountsModule, AuthGuard, errorStatus, ALGORITHMS, JwtVerifier, validateEnvironment(), startTransport(), body (+13 more)

### Community 66 - "ColdTrack — Thiết kế backend MVP để duyệt"
Cohesion: 0.11
Nodes (18): 10.1. Simulator demo, 10.2. Chính sách dung lượng tạm thời, 10. Simulator, giữ dữ liệu và giới hạn Free, 11. Vận hành, Storage và kiểm thử, 12. Thứ tự triển khai và điểm duyệt, 13. Nguồn kỹ thuật, 1. Phạm vi và công nghệ, 3.1. Tài khoản và phân quyền (+10 more)

### Community 67 - "trip-evaluation.integration.test.ts"
Cohesion: 0.13
Nodes (14): evaluate(), EvaluationTestModule, Fixture, fixture(), ORIGINAL_CUSTOMER, ORIGINAL_DRIVER, ready(), request() (+6 more)

### Community 68 - "ColdTrack"
Cohesion: 0.29
Nodes (5): Simulator (3.7), Backend, Chạy frontend web, ColdTrack, Cấu trúc dự án

### Community 69 - "ApiError"
Cohesion: 0.15
Nodes (7): isUniqueConflict(), TripsService, asService(), ApiError, assertVersion(), canonicalJson(), proofFormat()

### Community 70 - "mqtt-client.ts"
Cohesion: 0.07
Nodes (25): Clock, RealClock, VirtualClock, base, commandSchema, Firmware, Journal, JournalRecord (+17 more)

### Community 72 - "2. Tài khoản, hồ sơ và quyền"
Cohesion: 0.50
Nodes (4): 2.1. Nguồn quyền, 2.2. Ma trận quyền, 2.3. Ranh giới dữ liệu, 2. Tài khoản, hồ sơ và quyền

### Community 73 - "5. Thời gian, ingest và SD"
Cohesion: 0.50
Nodes (4): 5.1. Định dạng bản tin, 5.2. Pipeline, 5.3. Mất kết nối và SD đầy, 5. Thời gian, ingest và SD

### Community 74 - "trip-segments.integration.test.ts"
Cohesion: 0.21
Nodes (9): complete(), depart(), Fixture, proof(), reading(), request(), SegmentsTestModule, Trip (+1 more)

### Community 75 - "shipments-api.integration.test.ts"
Cohesion: 0.22
Nodes (6): ShipmentsModule, account(), Resources, resources(), Shipment, ShipmentTestModule

### Community 76 - "schemas.ts"
Cohesion: 0.21
Nodes (12): canonical(), hash(), Log, CommandAck, commandAckSchema, DeviceEvent, envelope, eventSchema (+4 more)

### Community 77 - "Luồng hoạt động hiện tại của firmware"
Cohesion: 0.14
Nodes (13): 11. Cảm biến, 13. Các điểm cần ghi nhận để lập kế hoạch sửa, 1. Cấu trúc, 2. Khởi động — setup(), 4. Chọn Wi-Fi hay SIM7600, 8. Cảnh báo, Cửa, DHT22 (+5 more)

### Community 78 - "bootstrap.ts"
Cohesion: 0.19
Nodes (11): ApiErrorFilter, bootstrap(), apiCorsOptions(), Environment, loadEnvironment(), optionalValue, port, positiveInt (+3 more)

### Community 80 - "ingest/src/main.ts"
Cohesion: 0.18
Nodes (9): client, env, ingest, pending, pool, transport, ingestOptions(), publishSyncAck() (+1 more)

### Community 81 - "Ingest"
Cohesion: 0.33
Nodes (3): Drop, Ingest, Telemetry

### Community 82 - "trips-api.integration.test.ts"
Cohesion: 0.16
Nodes (14): account(), depart(), Fixture, fixture(), get(), JPEG, PNG, Proof (+6 more)

### Community 83 - "NguoiDung"
Cohesion: 0.22
Nodes (3): NguoiDung, CustomerRepository, DriverRepository

### Community 85 - "dependencies"
Cohesion: 0.20
Nodes (10): dependencies, lucide-react@^1.65.0, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.5, @supabase/supabase-js@2.119.0, tailwindcss@^4.3.3, @supabase/supabase-js (+2 more)

### Community 86 - "mqtt_periodic.cpp"
Cohesion: 0.14
Nodes (14): connectMqtt(), elapsedMs(), encode(), finish(), loop(), NamedTlsClient, onMessage(), publishSample() (+6 more)

### Community 87 - "approved"
Cohesion: 0.29
Nodes (11): 3. Bảng và ràng buộc chính, 3. Bảng và ràng buộc chính, 3. Bảng và ràng buộc chính, device(), reconnectDevices(), attempts(), approved(), create() (+3 more)

### Community 88 - "adminTypes.ts"
Cohesion: 0.11
Nodes (34): Modal(), ModalProps, CanhBao, ChuyenLichSu, LoHang, MucDoCanhBao, NhatKyHoatDong, TrangThaiLoHang (+26 more)

### Community 89 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, preview, test, typecheck

### Community 90 - "Reading"
Cohesion: 0.14
Nodes (16): 10. Điều khiển relay / TEC, FreeRTOS và đồng bộ, evalAlert(), readDoorOpen(), Reading, alert, door, gpsFix (+8 more)

### Community 91 - "mosquitto"
Cohesion: 0.20
Nodes (9): container_name, image, ports, restart, volumes, services, mosquitto, volumes (+1 more)

### Community 92 - "rollup.integration.test.ts"
Cohesion: 0.19
Nodes (7): Fixture, Options, scan(), start(), stop(), until(), Worker

### Community 93 - "main.cpp"
Cohesion: 0.19
Nodes (7): doAlertCall(), dumpSD(), loadConfig(), loop(), nowEpoch(), setup(), syncTimeFromGPS()

### Community 95 - "AlertLevel"
Cohesion: 0.18
Nodes (11): AlertEvt, level, temp, ts, AlertLevel, AL_CRITICAL, AL_DOOR, AL_HIGH (+3 more)

### Community 101 - "scripts"
Cohesion: 0.04
Nodes (53): scripts, build, check:local, db:migration, db:reset, db:seed, db:start, db:start:full (+45 more)

### Community 102 - "11. Bổ sung thiết kế để triển khai"
Cohesion: 0.22
Nodes (9): 11.1 Quy ước dữ liệu và giao dịch, 11.2 Hợp đồng HTTP API tối thiểu, 11.4 Tính liên tục và vòng đời cảnh báo, 11.5 Lệnh, outbox và cấu hình hiệu lực, 11.6 Hoàn thành chuyến và bằng chứng giao nhận, 11.7 Đọc dữ liệu, RLS và bí mật, 11.8 Tổng hợp, dung lượng và tác vụ nền, 11.9 Nghiệm thu bổ sung (+1 more)

### Community 103 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, emitDecoratorMetadata, esModuleInterop, experimentalDecorators, forceConsistentCasingInFileNames, module, moduleResolution, outDir (+8 more)

### Community 104 - "Thử Wi-Fi riêng — 2026-12-05"
Cohesion: 0.29
Nodes (6): Build, File thay đổi, Lệnh để người dùng chạy sau — chưa thực thi nạp, Môi trường thử, Sao lưu và xung đột, Thử Wi-Fi riêng — 2026-12-05

### Community 105 - "relay-commands.integration.test.ts"
Cohesion: 0.15
Nodes (10): TemperatureConfigsModule, account(), Command, Fixture, fixture(), ORIGINAL_DRIVER_PERMISSIONS, RelayTestModule, request() (+2 more)

### Community 106 - "Các bước"
Cohesion: 0.20
Nodes (9): BE-1: Dữ liệu, quyền, môi trường, BE-2: API, giao dịch, publisher, BE-3: Ingest, cảnh báo, simulator, demo, Các bước, Firmware (song song), Giai đoạn 0: Nền tảng, Kế hoạch triển khai backend ColdTrack, Quy tắc thực hiện (+1 more)

### Community 107 - "api"
Cohesion: 0.18
Nodes (11): healthcheck, init, ports, restart, volumes, interval, retries, start_period (+3 more)

### Community 108 - "BE-1-BE-3-implementation-plan.md"
Cohesion: 0.20
Nodes (6): BE-1 — Dữ liệu, quyền và môi trường, BE-2 — API, giao dịch và publisher, BE-3 — Firmware contract, ingest, simulator và demo, Bàn giao và giới hạn lượt này, Ghi chú thay đổi, Quyết định hiện hành

### Community 109 - "@nestjs/common"
Cohesion: 0.11
Nodes (25): Principal, AppModule, createApi(), DevicesModule, HealthModule, Principal, Principal, TripNotesDto (+17 more)

### Community 110 - "tsconfig.build.json"
Cohesion: 0.50
Nodes (3): exclude, extends, ./tsconfig.json

### Community 112 - "tsconfig.test.json"
Cohesion: 0.25
Nodes (7): compilerOptions, outDir, sourceMap, exclude, extends, include, ./tsconfig.json

### Community 113 - "scripts"
Cohesion: 0.25
Nodes (7): name, private, scripts, build, lint, start, test

### Community 114 - "TemperatureSample"
Cohesion: 0.13
Nodes (11): applyTemperature(), classifyTemperature(), pollTemperature(), restartTemperature(), temperatureError(), TemperatureSample, celsius, status (+3 more)

### Community 115 - "Config"
Cohesion: 0.40
Nodes (5): Config, setpoint, tempCritical, tempMax, tempMin

### Community 116 - "netTask"
Cohesion: 0.57
Nodes (7): 3. loop() và các tác vụ, 5. Kết nối MQTT, Vòng lặp chính, Đường truy cập SIM7600, ensureMqtt(), ensureNetwork(), netTask()

### Community 117 - "5. Hợp đồng MQTT"
Cohesion: 0.29
Nodes (7): 5.1 Topic, 5.2 Payload telemetry, 5.3 Sync ACK, 5.4 Lệnh điều khiển, 5.5 Time-sync, 5.6 Quyền ACL (Mosquitto), 5. Hợp đồng MQTT

### Community 118 - "simulator"
Cohesion: 0.40
Nodes (5): simulator, env_file, init, restart, volumes

### Community 120 - "ApprovalPage.tsx"
Cohesion: 0.20
Nodes (17): BackLink(), DataGate(), FieldProps, Header(), Sidebar(), AppLayout(), setup(), AlertsPage() (+9 more)

### Community 121 - "volumes"
Cohesion: 0.33
Nodes (6): volumes, mqtt-data, simulator-01, simulator-02, simulator-03, simulator-04

### Community 123 - "ref_node_fs"
Cohesion: 0.03
Nodes (63): RelayCommandsModule, Command, Event, publisherTransport(), Transport, device, env, mqtt (+55 more)

### Community 125 - "check-timestamp.mjs"
Cohesion: 0.29
Nodes (6): cpp, executable, output, publishOnce, root, source

### Community 126 - "11. Bổ sung thiết kế để triển khai"
Cohesion: 0.17
Nodes (12): 11.1 Quy ước dữ liệu và giao dịch, 11.2 Hợp đồng HTTP API tối thiểu, 11.4 Tính liên tục và vòng đời cảnh báo, 11.5.1 Thoát manual_off và ưu tiên firmware (F1/F12), 11.5.2 Tổng ngân sách off mỗi chuyến (F2), 11.5.3 Phục hồi control_seq khi hỏng flash/thay thiết bị (F10), 11.5 Lệnh, outbox và cấu hình hiệu lực, 11.6 Hoàn thành chuyến, độ phủ và bằng chứng giao nhận (+4 more)

### Community 127 - "coldtrack-web/package.json"
Cohesion: 0.13
Nodes (20): devDependencies, jsdom@^29.1.1, oxlint@^1.89.0, @testing-library/user-event@^14.6.8, @types/node@^24.19.2, @types/react@^19.3.0, @types/react-dom@^19.3.0, typescript@~7.0.2 (+12 more)

### Community 128 - "DemoState"
Cohesion: 0.10
Nodes (5): DemoState, Value, CustomerService, Value, DriverService

### Community 129 - "onMessage"
Cohesion: 0.36
Nodes (7): 9. Lệnh command, cfg đọc/ghi và khóa, controlTEC(), onMessage(), publishAck(), publishConfig(), saveConfig()

### Community 137 - "mqtt_temperature/check-schema.mjs"
Cohesion: 0.20
Nodes (10): statusSchema, telemetrySchema, executable, root, rows, samples, samplePayload(), program (+2 more)

### Community 138 - "mqtt_test.cpp"
Cohesion: 0.17
Nodes (11): connectMqtt(), encode(), halt(), loop(), NamedTlsClient, onMessage(), publishOnce(), reserveSession() (+3 more)

### Community 139 - "vite.config.ts"
Cohesion: 0.22
Nodes (7): @tailwindcss/vite@^4.3.3, vite@^8.3.5, @vitejs/plugin-react@^6.1.2, checkoutKey, @tailwindcss/vite, vite, @vitejs/plugin-react

### Community 140 - "Badge.tsx"
Cohesion: 0.31
Nodes (7): Badge(), BadgeProps, BadgeVariant, getVariantFromStatus(), variantStyles, PlaceholderPage(), PlaceholderProps

### Community 141 - "zod"
Cohesion: 0.29
Nodes (6): signal, toRealtimeSignal(), zod@4.6.7, subscribe(), row, zod

### Community 142 - "mqtt_test_protocol.h"
Cohesion: 0.20
Nodes (6): buildStatus(), buildTelemetry(), matchesSyncAck(), tlsServerName(), emit(), main()

### Community 143 - "MQTT test implementation plan"
Cohesion: 0.50
Nodes (3): Commands for the user only — NOT executed, MQTT test implementation plan, Reproduce offline checks

### Community 144 - "Các hàm trong main.cpp"
Cohesion: 0.38
Nodes (10): 6. Luồng telemetry, 7. SD: ghi và đồng bộ, Các hàm trong main.cpp, Sơ đồ mất mạng, bufferToSD(), buildJson(), flushSD(), publishAlert() (+2 more)

### Community 146 - "environment"
Cohesion: 0.33
Nodes (6): environment, CORS_ORIGINS, PORT, SUPABASE_JWT_ISSUER, SUPABASE_JWT_SECRET, SUPABASE_URL

### Community 147 - "api/src/main.ts"
Cohesion: 0.40
Nodes (4): app, corsFromEntrypoint(), enableCors, headers

### Community 148 - "seed-demo.ts"
Cohesion: 0.33
Nodes (8): accounts, deviceCodes, envPath, localUrl(), readIfPresent(), rootEnvPath, saveCredential(), seed()

### Community 149 - "Cold-chain ESP32 firmware (phần 1: ESP32 + MQTT)"
Cohesion: 0.25
Nodes (7): alert(), 1. Chạy Mosquitto, 2. Đấu nối (ESP32 DevKit V1), 3. Topic MQTT, 4. Test, 5. Lưu ý, Cold-chain ESP32 firmware (phần 1: ESP32 + MQTT)

### Community 153 - "ingest"
Cohesion: 0.33
Nodes (6): depends_on, env_file, init, restart, volumes, ingest

## Knowledge Gaps
- **94 isolated node(s):** `./tsconfig.json`, `./tsconfig.json`, `celsius`, `status`, `valid` (+89 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1090 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **35 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `online()` connect `5. Hợp đồng MQTT` to `online`, `trip-segments.integration.test.ts`, `netTask`, `5. Hợp đồng MQTT`, `Cold-chain ESP32 firmware (phần 1: ESP32 + MQTT)`?**
  _High betweenness centrality (0.085) - this node is a cross-community bridge._
- **What connects `./tsconfig.json`, `./tsconfig.json`, `celsius` to the rest of the system?**
  _94 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `.resolve` be split into smaller, more focused modules?**
  _Cohesion score 0.12903225806451613 - nodes in this community are weakly interconnected._
- **Why does `alert()` connect `Cold-chain ESP32 firmware (phần 1: ESP32 + MQTT)` to `Các hàm trong main.cpp`, `trip-evaluation.integration.test.ts`?**
  _High betweenness centrality (0.062) - this node is a cross-community bridge._
- **Should `Status Badges Content` be split into smaller, more focused modules?**
  _Cohesion score 0.053975363941769314 - nodes in this community are weakly interconnected._
- **Why does `6. Luồng telemetry` connect `Các hàm trong main.cpp` to `Luồng hoạt động hiện tại của firmware`, `netTask`, `Cold-chain ESP32 firmware (phần 1: ESP32 + MQTT)`?**
  _High betweenness centrality (0.061) - this node is a cross-community bridge._
- **Should `ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.4` be split into smaller, more focused modules?**
  _Cohesion score 0.058823529411764705 - nodes in this community are weakly interconnected._