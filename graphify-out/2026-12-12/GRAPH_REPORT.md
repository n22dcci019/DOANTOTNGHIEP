# Graph Report - DoAnTotNghiep  (2026-12-12)

## Corpus Check
- 396 files · ~275,686 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 47 file(s) not represented in the graph (top: (none) 12, .css 8, .xml 7)

## Summary
- 3457 nodes · 8131 edges · 188 communities (145 shown, 43 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 204 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `2c925bc4`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- mobileApi.ts
- ShipmentPages.tsx
- BE-0: Đặc tả thiết kế backend ColdTrack
- adminApiService.ts
- ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.4
- ColdTrack Backend
- Product Interface Rules
- environment
- trip-segments.integration.test.ts
- Driver Implementation Handoff
- ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.3
- coldtrack_models.dart
- Frontend TypeScript Configuration
- worker/src/main.ts
- Customer Implementation Handoff
- Node TypeScript Configuration
- Authentication Implementation Handoff
- Landing Implementation Handoff
- Admin Implementation Handoff
- Screen Role Mapping
- mqtt-local.ts
- worker/src/main.ts
- pending
- RelayController
- Project Setup Guide
- .create
- GuardFixtureController
- App.tsx
- adminTypes.ts
- login_screen.dart
- React Lint Rules
- mqtt_periodic.cpp
- Demo Environment Flags
- Cold Chain Architecture
- devicesApi.ts
- accounts.service.ts
- BE-0: Đặc tả thiết kế backend ColdTrack
- MutationDto
- assertVersion
- ct001_live.cpp
- schema.ts
- ApiRequest
- api_service.dart
- Run
- HistoryPages.tsx
- NotificationsQueryDto
- Graphify Navigation Rules
- HTML Document Shell
- coldtrack-be/package.json
- TypeScript Project References
- mqtt-credentials.integration.test.ts
- Các hàm trong main.cpp
- manager_trips_screen.dart
- mqtt_test_protocol.h
- TemperatureSample
- services
- x-app
- mosquitto-test
- environment
- AccountsService
- mosquitto
- manager_threshold_screen.dart
- ingest
- Kiểm thử siêu âm và relay offline — 2026-12-05
- @playwright/test
- data.ts
- ColdTrack — Thiết kế backend MVP để duyệt
- trip-evaluation.integration.test.ts
- ColdTrack
- ApiError
- mqtt-client.ts
- shipments-api.integration.test.ts
- 2. Tài khoản, hồ sơ và quyền
- 5. Thời gian, ingest và SD
- device-relay-commands.test.ts
- AuthContext.tsx
- AdminService
- Luồng hoạt động hiện tại của firmware
- bootstrap.ts
- rangeVi
- web_portal_screen.dart
- mqtt-tls.ts
- trips-api.integration.test.ts
- main.dart
- 2026-12-06-mqtt-test-temp.md
- DriverContext.tsx
- DemoState
- approved
- ShipmentsService
- dependencies
- intent-classifier.ts
- mosquitto
- TripsController
- dependencies
- customer_shipments_screen.dart
- AlertLevel
- Lightning Favicon Asset
- Reusable Icon Sprite
- Layered Hero Illustration
- React Branding Asset
- Vite Branding Asset
- scripts
- alert-engine.integration.test.ts
- compilerOptions
- Thử Wi-Fi riêng — 2026-12-05
- landingService.ts
- Các bước
- api
- BE-1-BE-3-implementation-plan.md
- @nestjs/common
- tsconfig.build.json
- .prettierrc.json
- tsconfig.test.json
- scripts
- LiveDevicesPanel.tsx
- Config
- ref_node_crypto
- Publisher
- simulator
- DatabaseLifecycle
- NguoiDung
- volumes
- driver_trip_screen.dart
- dependencies
- main.cpp
- 11. Bổ sung thiết kế để triển khai
- coldtrack-web/package.json
- ingest/src/main.ts
- Cold-chain ESP32 firmware (phần 1: ESP32 + MQTT)
- 2026-12-05-wifi-test.md
- 2026-12-05-real-device-provisioning.md
- gen-certs.sh script
- test-tls.sh
- schemas.ts
- mqtt_periodic.cpp
- publisher.integration.test.ts
- scripts
- TripEvaluation
- AuthPages.tsx
- MQTT test implementation plan
- LandingSections.tsx
- driver.test.tsx
- environment
- voice_service.dart
- adminService.ts
- alerts-api.integration.test.ts
- voice_assistant_panel.dart
- app_config.dart
- temperature_rules.dart
- ingest
- 11. Bổ sung thiết kế để triển khai
- screens_widget_test.dart
- thermal_bar.dart
- check-mqtt-local.ts
- sampleAndQueue
- 11. Bổ sung thiết kế để triển khai
- Reading
- analysis_options.yaml
- MainActivity.kt
- coldtrack_mobile
- react
- 5. Hợp đồng MQTT
- 5. Hợp đồng MQTT
- 5. Hợp đồng MQTT
- haversineDistanceKm
- HealthController
- check-ui-fixes.mjs

## God Nodes (most connected - your core abstractions)
1. `ApiRequest` - 68 edges
2. `ApiError` - 66 edges
3. `scripts` - 63 edges
4. `react` - 62 edges
5. `RequirePermission()` - 59 edges
6. `asService()` - 52 edges
7. `@nestjs/common` - 45 edges
8. `StatePanel()` - 43 edges
9. `pg` - 43 edges
10. `numberVi()` - 42 edges

## Surprising Connections (you probably didn't know these)
- `5.1 Topic` --references--> `online()`  [INFERRED]
  BE-0-backend-spec-review.md → coldtrack-be/test/trip-segments.integration.test.ts
- `5.1 Topic` --references--> `online()`  [INFERRED]
  BE-0-backend-spec-v0.3.md → coldtrack-be/test/trip-segments.integration.test.ts
- `5.1 Topic` --references--> `online()`  [INFERRED]
  BE-0-backend-spec-v0.4.md → coldtrack-be/test/trip-segments.integration.test.ts
- `11.1 Quy ước dữ liệu và giao dịch` --references--> `approved()`  [INFERRED]
  BE-0-backend-spec-review.md → coldtrack-be/test/shipments-api.integration.test.ts
- `11.2 Hợp đồng HTTP API tối thiểu` --references--> `approved()`  [INFERRED]
  BE-0-backend-spec-review.md → coldtrack-be/test/shipments-api.integration.test.ts

## Import Cycles
- None detected.

## Communities (188 total, 43 thin omitted)

### Community 0 - "mobileApi.ts"
Cohesion: 0.07
Nodes (65): SummaryMeta, BeforeInstallPromptEvent, MobileAppPage(), CustomerShipmentCard(), MobileCustomerView(), MobileCustomerViewProps, DriverAlertCard(), DriverHeroCard() (+57 more)

### Community 1 - "ShipmentPages.tsx"
Cohesion: 0.25
Nodes (36): Chart(), DataGate(), DataTable(), Filters(), PageHeading(), SearchBox(), SelectFilter(), StatePanel() (+28 more)

### Community 2 - "BE-0: Đặc tả thiết kế backend ColdTrack"
Cohesion: 0.15
Nodes (13): 0. Giả định và giá trị khởi đầu, 10. Chờ xác nhận, 12. Quyết định chờ chủ đồ án, 13. Đối chiếu rà soát, 14. Nghiệm thu bổ sung v0.4, 1. Kiến trúc và ranh giới truy cập, 2. ERD, 4. Ma trận quyền (+5 more)

### Community 3 - "adminApiService.ts"
Cohesion: 0.10
Nodes (40): MucDoCanhBao, TrangThaiLoHang, ApiAlertRow, ApiAuditLogRow, ApiAuditLogsResponse, ApiDriverRow, ApiTripRow, createAdminApiService() (+32 more)

### Community 4 - "ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.4"
Cohesion: 0.06
Nodes (32): 1. Phạm vi và thông số, 2. Kiến trúc và phân quyền, 3. Schema tối thiểu, 4.1 Dải nhiệt, 4.2 Relay tay, 4.3 Telemetry và giờ, 4. MQTT và firmware, 5. API BE-2 và tổng tắt tay (+24 more)

### Community 5 - "ColdTrack Backend"
Cohesion: 0.07
Nodes (27): Bước 0.1 — API, Bước 0.2 — Docker Compose TLS, Bước 1.1 — Baseline tài khoản, Bước 1.2 — Xe, thiết bị và phân công, Bước 1.3 — Lô, chuyến, giao nhận và phiên thiết bị, Bước 1.8 — Seed demo và kiểu Kysely, Bước 1.9 — MQTT TLS, Bước 2.1 — Guard API (+19 more)

### Community 6 - "Product Interface Rules"
Cohesion: 0.07
Nodes (8): Badge, ColdTrack Web: Quy tắc nghiệp vụ và từ vựng, Drawer, Header, Modal, Sidebar, StatCard, Table

### Community 7 - "environment"
Cohesion: 0.11
Nodes (24): depends_on, volumes, DATABASE_URL, MQTT_CA_FILE, MQTT_CONNECT_TIMEOUT_MS, MQTT_PROTOCOL_VERSION, MQTT_PUBLISH_TIMEOUT_MS, MQTT_SYNC_ACK_TIMEOUT_MS (+16 more)

### Community 8 - "trip-segments.integration.test.ts"
Cohesion: 0.10
Nodes (17): TripsModule, account(), Config, ConfigTestModule, create(), Fixture, fixture(), request() (+9 more)

### Community 9 - "Driver Implementation Handoff"
Cohesion: 0.09
Nodes (8): B4 — Tài xế ColdTrack Web, datChuan, DRIVER_HISTORY_OWNERS, DRIVER_RESOURCE_IDS, DriverProvider, DriverRepository, DriverService, trangThaiNhietDo

### Community 10 - "ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.3"
Cohesion: 0.14
Nodes (14): BE-1 — Nền dữ liệu, quyền và môi trường, BE-2 — API nghiệp vụ, transaction và lệnh, BE-3 — Ingest, firmware contract, cảnh báo và demo đầu-cuối, C1. Mosquitto xác thực thế nào?, C2. Đồng bộ trạng thái máy nén, C3. Ingest chạy ở đâu, chi phí và rủi ro?, C4. Realtime: bảng, kênh và kết nối, C5. Công cụ truy vấn và chống lệch schema (+6 more)

### Community 11 - "coldtrack_models.dart"
Cohesion: 0.02
Nodes (90): accessToken, ackId, acknowledgedAt, acks, activeTrip, AlertItem, alerts, allowed (+82 more)

### Community 12 - "Frontend TypeScript Configuration"
Cohesion: 0.10
Nodes (19): compilerOptions, allowArbitraryExtensions, allowImportingTsExtensions, erasableSyntaxOnly, jsx, lib, module, moduleDetection (+11 more)

### Community 13 - "worker/src/main.ts"
Cohesion: 0.13
Nodes (13): Alert, AlertEngine, Config, Log, micros(), Reading, Rule, rules (+5 more)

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

### Community 23 - "RelayController"
Cohesion: 0.09
Nodes (23): AckRecord, ackId, commandId, hasRetryAfter, reason, result, retryAfterSeconds, RelayController (+15 more)

### Community 24 - "Project Setup Guide"
Cohesion: 0.25
Nodes (6): Oxlint, React, React + TypeScript + Vite, SWC, TypeScript, Vite

### Community 25 - ".create"
Cohesion: 0.11
Nodes (3): CreateRelayCommandDto, RelayCommandsController, RelayCommandsService

### Community 27 - "App.tsx"
Cohesion: 0.15
Nodes (20): App(), HomeRedirect(), OverviewAlias(), useAuth(), ForbiddenPage(), NotFoundPage(), ProtectedRoute(), ProtectedRouteProps (+12 more)

### Community 28 - "adminTypes.ts"
Cohesion: 0.10
Nodes (35): BackLink(), DRIVER_HISTORY_OWNERS, DRIVER_MOCK, DRIVER_RESOURCE_IDS, driverMockConfig(), driverRuntime(), initialDriverSettings(), CanhBao (+27 more)

### Community 29 - "login_screen.dart"
Cohesion: 0.10
Nodes (17): authService, build, _config, createState, dispose, _emailCtrl, _error, initialConfig (+9 more)

### Community 30 - "React Lint Rules"
Cohesion: 0.33
Nodes (5): plugins, rules, react/only-export-components, react/rules-of-hooks, $schema

### Community 31 - "mqtt_periodic.cpp"
Cohesion: 0.20
Nodes (15): connectMqtt(), elapsedMs(), encode(), finish(), loop(), NamedTlsClient, onMessage(), publishSample() (+7 more)

### Community 32 - "Demo Environment Flags"
Cohesion: 0.33
Nodes (6): VITE_DEMO, VITE_DEMO, VITE_DEMO, VITE_DEMO, VITE_DEMO, VITE_DEMO

### Community 33 - "Cold Chain Architecture"
Cohesion: 0.33
Nodes (6): Audit log, coi lại giao thức MQTT : mosquitto mqtt, ETA, GPS, MQTT, Proof of Delivery

### Community 34 - "devicesApi.ts"
Cohesion: 0.08
Nodes (27): createFakeApi(), ct001, recentIso(), sim01, DeviceCommandAck, DeviceCommandStatus, DeviceRelayCommandHistoryItem, devicesApi (+19 more)

### Community 35 - "accounts.service.ts"
Cohesion: 0.21
Nodes (4): AuditLogsQueryDto, CreateAccountDto, UpdateProfileDto, UpdateTemperatureThresholdsDto

### Community 36 - "BE-0: Đặc tả thiết kế backend ColdTrack"
Cohesion: 0.15
Nodes (13): 0. Giả định và giá trị khởi đầu, 10. Chờ xác nhận, 12. Quyết định chờ chủ đồ án, 13. Đối chiếu rà soát, 14. Nghiệm thu bổ sung v0.3, 1. Kiến trúc và ranh giới truy cập, 2. ERD, 4. Ma trận quyền (+5 more)

### Community 38 - "assertVersion"
Cohesion: 0.13
Nodes (7): TripGpsPointDto, TripNotesDto, TripProofDto, TripVersionDto, TripsService, assertVersion(), command()

### Community 39 - "ct001_live.cpp"
Cohesion: 0.17
Nodes (14): applyRelayPin(), connectMqtt(), encode(), loop(), monotonicMs(), NamedTlsClient, onMessage(), publishControlEvent() (+6 more)

### Community 40 - "schema.ts"
Cohesion: 0.04
Nodes (44): AccountAccess, AccountInvitations, AlertEngineState, AlertEvents, Alerts, AuditLogs, CustomerShipmentsView, CustomerTripsView (+36 more)

### Community 41 - "ApiRequest"
Cohesion: 0.09
Nodes (8): AlertsController, NotificationsController, DevicesController, ShipmentsController, TemperatureConfigsController, RequirePermission(), ApiRequest, IDEMPOTENT

### Community 42 - "api_service.dart"
Cohesion: 0.05
Nodes (34): accessToken, acknowledgeAlert, ApiException, baseUrl, _client, code, departTrip, fetchMySummaryRaw (+26 more)

### Community 43 - "Run"
Cohesion: 0.13
Nodes (14): buildTelemetry(), Record, acknowledged, messageId, reportedMissing, sentAt, Run, attempts (+6 more)

### Community 44 - "HistoryPages.tsx"
Cohesion: 0.13
Nodes (35): createEndpointDivIcon(), createVehicleDivIcon(), OSM_ATTRIBUTION, OSM_TILE_URL, DEFAULT_CENTER, formatDateTimeVi(), RealtimeDeviceMap(), RealtimeDeviceMapProps (+27 more)

### Community 45 - "NotificationsQueryDto"
Cohesion: 0.18
Nodes (5): AlertsQueryDto, AlertVersionDto, NotificationsQueryDto, ReadNotificationDto, ResolveAlertDto

### Community 46 - "Graphify Navigation Rules"
Cohesion: 0.67
Nodes (3): graphify, graphify query, graphify update

### Community 47 - "HTML Document Shell"
Cohesion: 0.67
Nodes (3): <!doctype html>, ColdTrack, Inter

### Community 48 - "coldtrack-be/package.json"
Cohesion: 0.07
Nodes (29): devDependencies, eslint@^10.15.0, @eslint/js@^10.0.1, jest@^30.5.2, kysely-codegen@0.20.0, prettier@3.10.1, supabase@3.1.0, tsx@4.23.15 (+21 more)

### Community 50 - "mqtt-credentials.integration.test.ts"
Cohesion: 0.13
Nodes (15): Đăng ký theo ứng dụng và tạo tài khoản, as(), ca, clients, db, delivered(), deniedWrite(), login() (+7 more)

### Community 51 - "Các hàm trong main.cpp"
Cohesion: 0.23
Nodes (19): 3. loop() và các tác vụ, 5. Kết nối MQTT, 6. Luồng telemetry, 7. SD: ghi và đồng bộ, Các hàm trong main.cpp, Sơ đồ mất mạng, Vòng lặp chính, Đường truy cập SIM7600 (+11 more)

### Community 52 - "manager_trips_screen.dart"
Cohesion: 0.10
Nodes (17): ManagerSummary, api, build, _buildTripCard, createState, _error, initialSummary, initState (+9 more)

### Community 53 - "mqtt_test_protocol.h"
Cohesion: 0.17
Nodes (10): parseIsoUtcSec(), parseTwoDigits(), applyRelayState(), buildStatus(), buildTelemetry(), isPlaceholder(), matchesSyncAck(), tlsServerName() (+2 more)

### Community 54 - "TemperatureSample"
Cohesion: 0.14
Nodes (9): applyTemperature(), classifyTemperature(), pollTemperature(), restartTemperature(), temperatureError(), TemperatureSample, celsius, status (+1 more)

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

### Community 59 - "AccountsService"
Cohesion: 0.10
Nodes (3): AccountsController, AccountsService, isUniqueConflict()

### Community 60 - "mosquitto"
Cohesion: 0.40
Nodes (5): image, ports, restart, volumes, mosquitto

### Community 61 - "manager_threshold_screen.dart"
Cohesion: 0.05
Nodes (36): ManagedTripItem, _activeCommandId, api, build, _buildAckStepperCard, _buildEditorCard, _buildHistoryCard, _buildSyncCard (+28 more)

### Community 62 - "ingest"
Cohesion: 0.24
Nodes (11): build, context, target, build, build, env_file, init, restart (+3 more)

### Community 63 - "Kiểm thử siêu âm và relay offline — 2026-12-05"
Cohesion: 0.11
Nodes (18): Bảng S2 chờ số liệu thật, Các mục còn cần xác nhận, Danh sách marker merge — chưa chọn phía, Ghi nhận trước khi làm, Kiểm thử siêu âm và relay offline — 2026-12-05, Kết quả S1–S7, Phát hiện từ kiểm tra tĩnh, Quy trình S1–S7: cách đo, tiêu chí đạt và điều kiện dừng (+10 more)

### Community 64 - "@playwright/test"
Cohesion: 0.14
Nodes (6): @playwright/test@^1.64.1, problems, problems, problems, problems, @playwright/test

### Community 65 - "data.ts"
Cohesion: 0.10
Nodes (22): open(), open(), auth, Probe(), ADMIN_MOCK_OPTIONS, createAdminMockData(), AUTH_MOCK, MOCK_CANH_BAO (+14 more)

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
Cohesion: 0.08
Nodes (7): AlertsService, DevicesService, TemperatureConfigsService, asService(), ApiError, canonicalJson(), proofFormat()

### Community 70 - "mqtt-client.ts"
Cohesion: 0.07
Nodes (27): Clock, RealClock, VirtualClock, base, commandSchema, Firmware, Journal, JournalRecord (+19 more)

### Community 71 - "shipments-api.integration.test.ts"
Cohesion: 0.13
Nodes (11): AssignShipmentDto, CreateShipmentDto, RejectShipmentDto, ShipmentVersionDto, UpdateShipmentDto, ShipmentsModule, account(), Resources (+3 more)

### Community 72 - "2. Tài khoản, hồ sơ và quyền"
Cohesion: 0.50
Nodes (4): 2.1. Nguồn quyền, 2.2. Ma trận quyền, 2.3. Ranh giới dữ liệu, 2. Tài khoản, hồ sơ và quyền

### Community 73 - "5. Thời gian, ingest và SD"
Cohesion: 0.50
Nodes (4): 5.1. Định dạng bản tin, 5.2. Pipeline, 5.3. Mất kết nối và SD đầy, 5. Thời gian, ingest và SD

### Community 74 - "device-relay-commands.test.ts"
Cohesion: 0.10
Nodes (9): DeviceRelayCommandDto, DevicesQueryDto, DeviceTelemetryQueryDto, DeviceTemperatureConfigDto, CreateTemperatureConfigDto, class-transformer@0.5.1, class-validator@0.15.1, class-transformer (+1 more)

### Community 75 - "AuthContext.tsx"
Cohesion: 0.14
Nodes (24): anonymousUser, AuthContext, AuthContextType, AuthProvider(), GuestRoute(), allowedPaths, postLoginDestination(), AuthError (+16 more)

### Community 77 - "Luồng hoạt động hiện tại của firmware"
Cohesion: 0.14
Nodes (13): 11. Cảm biến, 13. Các điểm cần ghi nhận để lập kế hoạch sửa, 1. Cấu trúc, 2. Khởi động — setup(), 4. Chọn Wi-Fi hay SIM7600, 8. Cảnh báo, Cửa, DHT22 (+5 more)

### Community 78 - "bootstrap.ts"
Cohesion: 0.16
Nodes (11): ApiErrorFilter, bootstrap(), apiCorsOptions(), Environment, loadEnvironment(), ServiceRole, Resources, app (+3 more)

### Community 79 - "rangeVi"
Cohesion: 0.22
Nodes (23): ErrorNotice(), KeyValues(), Status(), AuthButton(), Modal(), ModalProps, ApprovalForm(), DriverManagement() (+15 more)

### Community 80 - "web_portal_screen.dart"
Cohesion: 0.09
Nodes (19): build, _canGoBack, _controller, createState, didUpdateWidget, enabled, _errorText, _hasError (+11 more)

### Community 81 - "mqtt-tls.ts"
Cohesion: 0.16
Nodes (21): ingestOptions(), publisherTransport(), LOCAL_HOSTS, MqttServiceRole, parseMqttTlsUrl(), parsePositiveMs(), parseProtocolVersion(), readOptionalCa() (+13 more)

### Community 82 - "trips-api.integration.test.ts"
Cohesion: 0.16
Nodes (14): account(), depart(), Fixture, fixture(), get(), JPEG, PNG, Proof (+6 more)

### Community 83 - "main.dart"
Cohesion: 0.10
Nodes (15): _authService, _bootstrap, _bootstrapping, build, _buildHome, _config, createState, dispose (+7 more)

### Community 85 - "DriverContext.tsx"
Cohesion: 0.23
Nodes (15): FloatingVoiceAssistant(), Header(), Sidebar(), AppLayout(), setup(), renderRoute(), SettingsPage(), AdminContext (+7 more)

### Community 86 - "DemoState"
Cohesion: 0.10
Nodes (6): AdminContextValue, DemoState, Value, CustomerService, Value, DriverService

### Community 87 - "approved"
Cohesion: 0.21
Nodes (14): 3. Bảng và ràng buộc chính, 11.1 Quy ước dữ liệu và giao dịch, 3. Bảng và ràng buộc chính, 11.1 Quy ước dữ liệu và giao dịch, 11.2 Hợp đồng HTTP API tối thiểu, 3. Bảng và ràng buộc chính, device(), reconnectDevices() (+6 more)

### Community 89 - "dependencies"
Cohesion: 0.13
Nodes (15): dependencies, leaflet@^1.9.4, lucide-react@^1.65.0, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.5, @supabase/supabase-js@2.119.0, tailwindcss@^4.3.3 (+7 more)

### Community 90 - "intent-classifier.ts"
Cohesion: 0.06
Nodes (31): VoiceQueryDto, AssistantController, AssistantService, shortCode(), toNum(), AssistantIntent, ClassifierSource, classifyIntent() (+23 more)

### Community 91 - "mosquitto"
Cohesion: 0.20
Nodes (9): container_name, image, ports, restart, volumes, services, mosquitto, volumes (+1 more)

### Community 93 - "dependencies"
Cohesion: 0.06
Nodes (38): dependencies, dotenv@18.0.10, helmet@8.3.0, jose@6.2.17, kysely@0.29.8, multer@^2.5.0, @nestjs/common@12.4.2, @nestjs/config@^12.1.1 (+30 more)

### Community 94 - "customer_shipments_screen.dart"
Cohesion: 0.11
Nodes (16): CustomerSummary, api, build, _buildShipmentCard, createState, CustomerShipmentsScreen, _CustomerShipmentsScreenState, _error (+8 more)

### Community 95 - "AlertLevel"
Cohesion: 0.18
Nodes (11): AlertEvt, level, temp, ts, AlertLevel, AL_CRITICAL, AL_DOOR, AL_HIGH (+3 more)

### Community 101 - "scripts"
Cohesion: 0.03
Nodes (63): scripts, build, check:local, check:mqtt, check:mqtt-cloud, cloud:down, cloud:up, db:migration (+55 more)

### Community 102 - "alert-engine.integration.test.ts"
Cohesion: 0.16
Nodes (8): EngineTestModule, Fixture, SampleOptions, scan(), start(), stop(), until(), Worker

### Community 103 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, emitDecoratorMetadata, esModuleInterop, experimentalDecorators, forceConsistentCasingInFileNames, module, moduleResolution, outDir (+8 more)

### Community 104 - "Thử Wi-Fi riêng — 2026-12-05"
Cohesion: 0.29
Nodes (6): Build, File thay đổi, Lệnh để người dùng chạy sau — chưa thực thi nạp, Môi trường thử, Sao lưu và xung đột, Thử Wi-Fi riêng — 2026-12-05

### Community 105 - "landingService.ts"
Cohesion: 0.19
Nodes (13): customerMockConfig(), LANDING_MOCK_OPTIONS, LANDING_TESTIMONIALS, landingMockPresets(), landingMockRecords(), PublicMilestone, PublicTracking, Testimonial (+5 more)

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
Cohesion: 0.06
Nodes (48): UpdateNotificationPreferencesDto, AccountsModule, AlertsModule, Principal, AppModule, createApi(), AssistantModule, Principal (+40 more)

### Community 110 - "tsconfig.build.json"
Cohesion: 0.50
Nodes (3): exclude, extends, ./tsconfig.json

### Community 112 - "tsconfig.test.json"
Cohesion: 0.25
Nodes (7): compilerOptions, outDir, sourceMap, exclude, extends, include, ./tsconfig.json

### Community 113 - "scripts"
Cohesion: 0.25
Nodes (7): name, private, scripts, build, lint, start, test

### Community 114 - "LiveDevicesPanel.tsx"
Cohesion: 0.21
Nodes (13): formatDateTimeVi(), formatTimeOnlyVi(), LiveDevicesPanel(), LiveTemperatureChart(), Badge(), BadgeProps, BadgeVariant, getVariantFromStatus() (+5 more)

### Community 115 - "Config"
Cohesion: 0.40
Nodes (5): Config, setpoint, tempCritical, tempMax, tempMin

### Community 116 - "ref_node_crypto"
Cohesion: 0.03
Nodes (77): optionalValue, port, positiveInt, schema, signal, toRealtimeSignal(), mqtt@5.16.1, device (+69 more)

### Community 117 - "Publisher"
Cohesion: 0.22
Nodes (5): Command, Event, publishCommand(), Publisher, Transport

### Community 118 - "simulator"
Cohesion: 0.40
Nodes (5): simulator, env_file, init, restart, volumes

### Community 120 - "NguoiDung"
Cohesion: 0.22
Nodes (3): NguoiDung, CustomerRepository, DriverRepository

### Community 121 - "volumes"
Cohesion: 0.33
Nodes (6): volumes, mqtt-data, simulator-01, simulator-02, simulator-03, simulator-04

### Community 123 - "driver_trip_screen.dart"
Cohesion: 0.07
Nodes (24): DriverSummary, _ackAlert, api, build, _buildAlertCard, _buildEmptyTrip, _buildHeroCard, _buildSensorGrid (+16 more)

### Community 124 - "dependencies"
Cohesion: 0.07
Nodes (26): dependencies, cupertino_icons, flutter, flutter_tts, http, intl, material_ui, shared_preferences (+18 more)

### Community 125 - "main.cpp"
Cohesion: 0.19
Nodes (9): 9. Lệnh command, cfg đọc/ghi và khóa, controlTEC(), loadConfig(), onMessage(), publishAck(), publishConfig(), saveConfig() (+1 more)

### Community 126 - "11. Bổ sung thiết kế để triển khai"
Cohesion: 0.20
Nodes (10): 11.4 Tính liên tục và vòng đời cảnh báo, 11.5.1 Thoát manual_off và ưu tiên firmware (F1/F12), 11.5.2 Tổng ngân sách off mỗi chuyến (F2), 11.5.3 Phục hồi control_seq khi hỏng flash/thay thiết bị (F10), 11.5 Lệnh, outbox và cấu hình hiệu lực, 11.6 Hoàn thành chuyến, độ phủ và bằng chứng giao nhận, 11.7 Đọc dữ liệu, RLS và bí mật, 11.8 Tổng hợp, dung lượng và tác vụ nền (+2 more)

### Community 127 - "coldtrack-web/package.json"
Cohesion: 0.10
Nodes (25): devDependencies, jsdom@^29.1.1, oxlint@^1.89.0, @testing-library/react@^16.3.3, @testing-library/user-event@^14.6.8, @types/node@^24.19.2, @types/react@^19.3.0, @types/react-dom@^19.3.0 (+17 more)

### Community 128 - "ingest/src/main.ts"
Cohesion: 0.17
Nodes (9): client, env, ingest, pending, pool, transport, publishSyncAck(), validateEnvironment() (+1 more)

### Community 129 - "Cold-chain ESP32 firmware (phần 1: ESP32 + MQTT)"
Cohesion: 0.17
Nodes (11): 11.3 Thời gian, gửi bù và phân chuyến, 11.3 Thời gian, gửi bù và phân chuyến, 11.3 Thời gian, gửi bù và phân chuyến, alert(), online(), 1. Chạy Mosquitto, 2. Đấu nối (ESP32 DevKit V1), 3. Topic MQTT (+3 more)

### Community 137 - "schemas.ts"
Cohesion: 0.06
Nodes (40): canonical(), Drop, hash(), Ingest, Log, CommandAck, commandAckSchema, DeviceEvent (+32 more)

### Community 138 - "mqtt_periodic.cpp"
Cohesion: 0.09
Nodes (12): connectMqtt(), encode(), halt(), loop(), NamedTlsClient, onMessage(), publishOnce(), reserveSession() (+4 more)

### Community 139 - "publisher.integration.test.ts"
Cohesion: 0.15
Nodes (10): TemperatureConfigsModule, account(), Command, Fixture, fixture(), ORIGINAL_DRIVER_PERMISSIONS, RelayTestModule, request() (+2 more)

### Community 140 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, preview, test, typecheck

### Community 141 - "TripEvaluation"
Cohesion: 0.17
Nodes (7): shutdown(), TripEvaluation, evaluateLockedTrip(), EvaluationQuery, Metrics, pool, worker

### Community 142 - "AuthPages.tsx"
Cohesion: 0.12
Nodes (18): AuthService, ResetRequest, AuthFormKind, AuthFormValues, PASSWORD_HELP, valid, validateAuthForm(), validatePassword() (+10 more)

### Community 143 - "MQTT test implementation plan"
Cohesion: 0.50
Nodes (3): Commands for the user only — NOT executed, MQTT test implementation plan, Reproduce offline checks

### Community 144 - "LandingSections.tsx"
Cohesion: 0.18
Nodes (29): landingContent, ArchitectureNode(), ComparisonItem(), FAQItem(), FeatureCard(), FoodRow(), icons, LandingArrow() (+21 more)

### Community 145 - "driver.test.tsx"
Cohesion: 0.29
Nodes (11): Identity(), setup(), DriverAlertsPage(), DriverCurrentPage(), DriverHistoryPage(), DriverSettingsPage(), createMockAdminService(), setup() (+3 more)

### Community 146 - "environment"
Cohesion: 0.33
Nodes (6): environment, CORS_ORIGINS, PORT, SUPABASE_JWT_ISSUER, SUPABASE_JWT_SECRET, SUPABASE_URL

### Community 147 - "voice_service.dart"
Cohesion: 0.07
Nodes (18): dispose, _errorMessage, init, _initialized, _isListening, _isSpeaking, _partialTranscript, speakScopedResponse (+10 more)

### Community 148 - "adminService.ts"
Cohesion: 0.11
Nodes (26): CUSTOMER_HISTORY_OWNERS, initialCustomerSettings(), buildProductCatalog(), findProductStandard(), PRODUCT_CATEGORIES, SYSTEM_TEMPERATURE_DEFAULTS, AdminError, TemperatureConfig (+18 more)

### Community 149 - "alerts-api.integration.test.ts"
Cohesion: 0.20
Nodes (6): Alert, AlertsTestModule, Notification, Page, request(), write()

### Community 150 - "voice_assistant_panel.dart"
Cohesion: 0.07
Nodes (25): ColdTrackApp, _ColdTrackAppState, VoiceQueryResponse, ManagerThresholdScreen, _ManagerThresholdScreenState, api, build, _confirmingAction (+17 more)

### Community 151 - "app_config.dart"
Cohesion: 0.11
Nodes (15): apiBaseUrl, _defaultApiUrl, defaults, _defaultSupabaseKey, _defaultSupabaseUrl, _kApiUrlKey, kDemoMode, _kSupabaseKeyKey (+7 more)

### Community 152 - "temperature_rules.dart"
Cohesion: 0.12
Nodes (15): commandFailureReasonVi, commandStatusVi, configStatusVi, exceed, formatDateTimeVi, formatRangeVi, formatTempVi, formatTimeShortVi (+7 more)

### Community 153 - "ingest"
Cohesion: 0.33
Nodes (6): depends_on, env_file, init, restart, volumes, ingest

### Community 154 - "11. Bổ sung thiết kế để triển khai"
Cohesion: 0.22
Nodes (9): 11.1 Quy ước dữ liệu và giao dịch, 11.2 Hợp đồng HTTP API tối thiểu, 11.4 Tính liên tục và vòng đời cảnh báo, 11.5 Lệnh, outbox và cấu hình hiệu lực, 11.6 Hoàn thành chuyến và bằng chứng giao nhận, 11.7 Đọc dữ liệu, RLS và bí mật, 11.8 Tổng hợp, dung lượng và tác vụ nền, 11.9 Nghiệm thu bổ sung (+1 more)

### Community 155 - "screens_widget_test.dart"
Cohesion: 0.12
Nodes (6): ApiService, VoiceService, fakeApi, main, voice, main

### Community 156 - "thermal_bar.dart"
Cohesion: 0.13
Nodes (9): _ToolbarButton, build, currentTemp, _fraction, _scaleMax, _scaleMin, targetMax, targetMin (+1 more)

### Community 157 - "check-mqtt-local.ts"
Cohesion: 0.31
Nodes (8): args, ca, caPath, loadEnvFile(), probe(), runCheck(), runWatch(), watchMode

### Community 158 - "sampleAndQueue"
Cohesion: 0.28
Nodes (9): 10. Điều khiển relay / TEC, 12. Thời gian và trạng thái, FreeRTOS và đồng bộ, evalAlert(), loop(), nowEpoch(), lat, sampleAndQueue() (+1 more)

### Community 162 - "11. Bổ sung thiết kế để triển khai"
Cohesion: 0.25
Nodes (8): 11.2 Hợp đồng HTTP API tối thiểu, 11.4 Tính liên tục và vòng đời cảnh báo, 11.5 Lệnh, outbox và cấu hình hiệu lực, 11.6 Hoàn thành chuyến, độ phủ và bằng chứng giao nhận, 11.7 Đọc dữ liệu, RLS và bí mật, 11.8 Tổng hợp, dung lượng và tác vụ nền, 11.9 Nghiệm thu bổ sung, 11. Bổ sung thiết kế để triển khai

### Community 163 - "Reading"
Cohesion: 0.20
Nodes (10): Reading, alert, door, gpsFix, hum, lon, speed, tec (+2 more)

### Community 164 - "analysis_options.yaml"
Cohesion: 0.33
Nodes (5): analyzer, exclude, include, linter, rules

### Community 179 - "react"
Cohesion: 0.16
Nodes (24): validateEmail(), Panel(), SaveButton(), ThermalScale(), AuthField(), AuthMessage(), DrawerProps, FieldProps (+16 more)

### Community 180 - "5. Hợp đồng MQTT"
Cohesion: 0.29
Nodes (7): 5.1 Topic, 5.2 Payload telemetry, 5.3 Sync ACK, 5.4 Lệnh điều khiển, 5.5 Time-sync, 5.6 Quyền ACL (Mosquitto), 5. Hợp đồng MQTT

### Community 181 - "5. Hợp đồng MQTT"
Cohesion: 0.29
Nodes (7): 5.1 Topic, 5.2 Payload telemetry, 5.3 Sync ACK, 5.4 Lệnh điều khiển, 5.5 Time-sync, 5.6 Quyền ACL (Mosquitto), 5. Hợp đồng MQTT

### Community 182 - "5. Hợp đồng MQTT"
Cohesion: 0.29
Nodes (7): 5.1 Topic, 5.2 Payload telemetry, 5.3 Sync ACK, 5.4 Lệnh điều khiển, 5.5 Time-sync, 5.6 Quyền ACL (Mosquitto), 5. Hợp đồng MQTT

### Community 183 - "haversineDistanceKm"
Cohesion: 0.62
Nodes (4): calculateRouteDistanceKm(), filterStationaryPoints(), haversineDistanceKm(), toRadians()

## Knowledge Gaps
- **437 isolated node(s):** `_authService`, `_voiceService`, `_config`, `_session`, `_bootstrapping` (+432 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1617 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **43 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `alert()` connect `Cold-chain ESP32 firmware (phần 1: ESP32 + MQTT)` to `Các hàm trong main.cpp`, `trip-evaluation.integration.test.ts`?**
  _High betweenness centrality (0.156) - this node is a cross-community bridge._
- **What connects `_authService`, `_voiceService`, `_config` to the rest of the system?**
  _437 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `mobileApi.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06660006660006661 - nodes in this community are weakly interconnected._
- **Why does `6. Luồng telemetry` connect `Các hàm trong main.cpp` to `Cold-chain ESP32 firmware (phần 1: ESP32 + MQTT)`, `Luồng hoạt động hiện tại của firmware`?**
  _High betweenness centrality (0.156) - this node is a cross-community bridge._
- **Should `adminApiService.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09647058823529411 - nodes in this community are weakly interconnected._
- **Why does `online()` connect `Cold-chain ESP32 firmware (phần 1: ESP32 + MQTT)` to `trip-segments.integration.test.ts`, `Các hàm trong main.cpp`, `5. Hợp đồng MQTT`, `5. Hợp đồng MQTT`, `5. Hợp đồng MQTT`, `sampleAndQueue`?**
  _High betweenness centrality (0.148) - this node is a cross-community bridge._
- **Should `ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.4` be split into smaller, more focused modules?**
  _Cohesion score 0.058823529411764705 - nodes in this community are weakly interconnected._