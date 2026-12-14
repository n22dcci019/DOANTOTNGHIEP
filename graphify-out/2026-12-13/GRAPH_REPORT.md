# Graph Report - DoAnTotNghiep  (2026-12-13)

## Corpus Check
- 396 files · ~275,694 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 47 file(s) not represented in the graph (top: (none) 12, .css 8, .xml 7)

## Summary
- 3452 nodes · 8117 edges · 186 communities (138 shown, 48 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 204 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `2c925bc4`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- mobileApi.ts
- HistoryPages.tsx
- BE-0: Đặc tả thiết kế backend ColdTrack
- adminApiService.ts
- ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.4
- ColdTrack Backend
- Product Interface Rules
- environment
- publisher.integration.test.ts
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
- ApiError
- ct001_live.cpp
- schema.ts
- customer_shipments_screen.dart
- api_service.dart
- Run
- HistoryPages.tsx
- NotificationsQueryDto
- Graphify Navigation Rules
- HTML Document Shell
- coldtrack-be/package.json
- TypeScript Project References
- mqtt-credentials.integration.test.ts
- AuthPages.tsx
- manager_trips_screen.dart
- mqtt_test_protocol.h
- TemperatureSample
- services
- x-app
- mosquitto-test
- environment
- ApiRequest
- mosquitto
- manager_threshold_screen.dart
- ingest
- Kiểm thử siêu âm và relay offline — 2026-12-05
- @playwright/test
- adminTypes.ts
- ColdTrack — Thiết kế backend MVP để duyệt
- trip-evaluation.integration.test.ts
- ColdTrack
- thermal_bar.dart
- mqtt-client.ts
- .create
- 2. Tài khoản, hồ sơ và quyền
- 5. Thời gian, ingest và SD
- DevicesService
- AuthContext.tsx
- dependencies
- Luồng hoạt động hiện tại của firmware
- bootstrap.ts
- api-guard.integration.test.ts
- web_portal_screen.dart
- mqtt-tls.ts
- trips-api.integration.test.ts
- 2026-12-06-mqtt-test-temp.md
- useAuth
- DemoState
- approved
- DB
- shipments-api.integration.test.ts
- intent-classifier.ts
- mosquitto
- rollup.integration.test.ts
- BE-0-thiet-ke-backend-coldtrack.md
- .voiceQuery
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
- LandingPage.tsx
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
- check-ui-fixes.mjs
- MQTT test implementation plan
- LandingSections.tsx
- 4. MQTT và firmware
- environment
- voice_service.dart
- adminService.ts
- simulator.integration.test.ts
- voice_assistant_panel.dart
- app_config.dart
- temperature_rules.dart
- ingest
- 3. ERD
- screens_widget_test.dart
- 9. GPS và Realtime
- check-mqtt-local.ts
- Bước 3.5 — Rollup phút
- Reading
- analysis_options.yaml
- MainActivity.kt
- coldtrack_mobile
- react
- trips.service.ts
- HealthController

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
- `6. Luồng telemetry` --references--> `alert()`  [INFERRED]
  smart-cold-chain-main/docs/flow-current.md → coldtrack-be/test/trip-evaluation.integration.test.ts
- `11.3 Thời gian, gửi bù và phân chuyến` --references--> `online()`  [INFERRED]
  BE-0-backend-spec-review.md → coldtrack-be/test/trip-segments.integration.test.ts

## Import Cycles
- None detected.

## Communities (186 total, 48 thin omitted)

### Community 0 - "mobileApi.ts"
Cohesion: 0.07
Nodes (66): SummaryMeta, BeforeInstallPromptEvent, MobileAppPage(), CustomerShipmentCard(), MobileCustomerView(), MobileCustomerViewProps, DriverAlertCard(), DriverHeroCard() (+58 more)

### Community 1 - "HistoryPages.tsx"
Cohesion: 0.26
Nodes (40): Chart(), DataGate(), DataTable(), Filters(), KeyValues(), PageHeading(), SearchBox(), SelectFilter() (+32 more)

### Community 2 - "BE-0: Đặc tả thiết kế backend ColdTrack"
Cohesion: 0.10
Nodes (20): 0. Giả định và giá trị khởi đầu, 10. Chờ xác nhận, 12. Quyết định chờ chủ đồ án, 13. Đối chiếu rà soát, 14. Nghiệm thu bổ sung v0.4, 1. Kiến trúc và ranh giới truy cập, 2. ERD, 4. Ma trận quyền (+12 more)

### Community 3 - "adminApiService.ts"
Cohesion: 0.07
Nodes (49): LANDING_MOCK_OPTIONS, LANDING_TESTIMONIALS, landingMockPresets(), landingMockRecords(), PublicMilestone, PublicTracking, Testimonial, MucDoCanhBao (+41 more)

### Community 4 - "ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.4"
Cohesion: 0.11
Nodes (19): BE-1 — Nền dữ liệu, quyền và môi trường, BE-2 — API nghiệp vụ, transaction và lệnh, BE-3 — Ingest, firmware contract, cảnh báo và demo đầu-cuối, Bổ sung nghiệm thu F1–F15, C1. Mosquitto xác thực thế nào?, C2. Đồng bộ trạng thái máy nén, C3. Ingest chạy ở đâu, chi phí và rủi ro?, C4. Realtime: bảng, kênh và kết nối (+11 more)

### Community 5 - "ColdTrack Backend"
Cohesion: 0.08
Nodes (25): Bước 0.1 — API, Bước 0.2 — Docker Compose TLS, Bước 1.1 — Baseline tài khoản, Bước 1.2 — Xe, thiết bị và phân công, Bước 1.3 — Lô, chuyến, giao nhận và phiên thiết bị, Bước 1.8 — Seed demo và kiểu Kysely, Bước 1.9 — MQTT TLS, Bước 2.1 — Guard API (+17 more)

### Community 6 - "Product Interface Rules"
Cohesion: 0.07
Nodes (8): Badge, ColdTrack Web: Quy tắc nghiệp vụ và từ vựng, Drawer, Header, Modal, Sidebar, StatCard, Table

### Community 7 - "environment"
Cohesion: 0.11
Nodes (24): depends_on, volumes, DATABASE_URL, MQTT_CA_FILE, MQTT_CONNECT_TIMEOUT_MS, MQTT_PROTOCOL_VERSION, MQTT_PUBLISH_TIMEOUT_MS, MQTT_SYNC_ACK_TIMEOUT_MS (+16 more)

### Community 8 - "publisher.integration.test.ts"
Cohesion: 0.05
Nodes (27): TemperatureConfigsModule, TripsModule, mqtt@5.16.1, device, env, mqtt, reading(), status() (+19 more)

### Community 9 - "Driver Implementation Handoff"
Cohesion: 0.09
Nodes (8): B4 — Tài xế ColdTrack Web, datChuan, DRIVER_HISTORY_OWNERS, DRIVER_RESOURCE_IDS, DriverProvider, DriverRepository, DriverService, trangThaiNhietDo

### Community 10 - "ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.3"
Cohesion: 0.14
Nodes (14): BE-1 — Nền dữ liệu, quyền và môi trường, BE-2 — API nghiệp vụ, transaction và lệnh, BE-3 — Ingest, firmware contract, cảnh báo và demo đầu-cuối, C1. Mosquitto xác thực thế nào?, C2. Đồng bộ trạng thái máy nén, C3. Ingest chạy ở đâu, chi phí và rủi ro?, C4. Realtime: bảng, kênh và kết nối, C5. Công cụ truy vấn và chống lệch schema (+6 more)

### Community 11 - "coldtrack_models.dart"
Cohesion: 0.02
Nodes (91): accessToken, ackId, acknowledgedAt, acks, activeTrip, AlertItem, alerts, allowed (+83 more)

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
Cohesion: 0.18
Nodes (24): derive, hashMosquittoCredential(), matchesMosquittoHash(), parseRealProvisionArgs(), provisionDeviceCredential(), assertDeviceCode(), assertDeviceIdentity(), assertSim() (+16 more)

### Community 21 - "worker/src/main.ts"
Cohesion: 0.18
Nodes (7): engine, env, evaluation, pool, publisher, rollup, Rollup

### Community 22 - "pending"
Cohesion: 0.11
Nodes (17): 0. Giả định và giá trị khởi đầu, 10. Chờ xác nhận, 12. Phiếu rà soát của chủ đồ án, 1. Kiến trúc và ranh giới truy cập, 2. ERD, 4. Ma trận quyền, 5.1 Topic, 5.2 Payload telemetry (+9 more)

### Community 23 - "RelayController"
Cohesion: 0.09
Nodes (23): AckRecord, ackId, commandId, hasRetryAfter, reason, result, retryAfterSeconds, RelayController (+15 more)

### Community 24 - "Project Setup Guide"
Cohesion: 0.25
Nodes (6): Oxlint, React, React + TypeScript + Vite, SWC, TypeScript, Vite

### Community 27 - "App.tsx"
Cohesion: 0.11
Nodes (30): App(), HomeRedirect(), OverviewAlias(), RootRoute(), NotFoundPage(), open(), SettingsPage(), AuthFormPage() (+22 more)

### Community 28 - "adminTypes.ts"
Cohesion: 0.16
Nodes (22): DRIVER_HISTORY_OWNERS, DRIVER_MOCK, DRIVER_RESOURCE_IDS, driverMockConfig(), driverRuntime(), initialDriverSettings(), adminService, TemperatureConfig (+14 more)

### Community 29 - "login_screen.dart"
Cohesion: 0.06
Nodes (26): ServerConfig, _bootstrap, _bootstrapping, build, _config, createState, initState, main (+18 more)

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
Cohesion: 0.17
Nodes (5): AuditLogsQueryDto, CreateAccountDto, UpdateNotificationPreferencesDto, UpdateProfileDto, UpdateTemperatureThresholdsDto

### Community 36 - "BE-0: Đặc tả thiết kế backend ColdTrack"
Cohesion: 0.10
Nodes (20): 0. Giả định và giá trị khởi đầu, 10. Chờ xác nhận, 12. Quyết định chờ chủ đồ án, 13. Đối chiếu rà soát, 14. Nghiệm thu bổ sung v0.3, 1. Kiến trúc và ranh giới truy cập, 2. ERD, 4. Ma trận quyền (+12 more)

### Community 38 - "ApiError"
Cohesion: 0.07
Nodes (10): AccountsService, isUniqueConflict(), AlertsService, TripsService, asService(), ApiError, assertVersion(), canonicalJson() (+2 more)

### Community 39 - "ct001_live.cpp"
Cohesion: 0.21
Nodes (14): applyRelayPin(), connectMqtt(), encode(), loop(), monotonicMs(), NamedTlsClient, onMessage(), publishControlEvent() (+6 more)

### Community 40 - "schema.ts"
Cohesion: 0.04
Nodes (44): AccountAccess, AccountInvitations, AlertEngineState, AlertEvents, Alerts, AuditLogs, CustomerShipmentsView, CustomerTripsView (+36 more)

### Community 41 - "customer_shipments_screen.dart"
Cohesion: 0.09
Nodes (20): ColdTrackApp, _ColdTrackAppState, CustomerSummary, api, build, _buildShipmentCard, createState, CustomerShipmentsScreen (+12 more)

### Community 42 - "api_service.dart"
Cohesion: 0.05
Nodes (34): accessToken, acknowledgeAlert, ApiException, baseUrl, _client, code, departTrip, fetchMySummaryRaw (+26 more)

### Community 43 - "Run"
Cohesion: 0.11
Nodes (14): buildTelemetry(), Record, acknowledged, messageId, reportedMissing, sentAt, Run, attempts (+6 more)

### Community 44 - "HistoryPages.tsx"
Cohesion: 0.13
Nodes (31): createEndpointDivIcon(), createVehicleDivIcon(), OSM_ATTRIBUTION, OSM_TILE_URL, DEFAULT_CENTER, formatDateTimeVi(), RealtimeDeviceMap(), RealtimeDeviceMapProps (+23 more)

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
Cohesion: 0.05
Nodes (54): dependencies, class-transformer@0.5.1, dotenv@18.0.10, helmet@8.3.0, kysely@0.29.8, multer@^2.5.0, @nestjs/common@12.4.2, @nestjs/config@^12.1.1 (+46 more)

### Community 50 - "mqtt-credentials.integration.test.ts"
Cohesion: 0.14
Nodes (15): Đăng ký theo ứng dụng và tạo tài khoản, as(), ca, clients, db, delivered(), deniedWrite(), login() (+7 more)

### Community 51 - "AuthPages.tsx"
Cohesion: 0.23
Nodes (12): AuthFormKind, AuthFormValues, PASSWORD_HELP, valid, validateAuthForm(), validatePassword(), AuthHeading(), AuthLayout() (+4 more)

### Community 52 - "manager_trips_screen.dart"
Cohesion: 0.10
Nodes (17): ManagerSummary, api, build, _buildTripCard, createState, _error, initialSummary, initState (+9 more)

### Community 53 - "mqtt_test_protocol.h"
Cohesion: 0.18
Nodes (10): parseIsoUtcSec(), parseTwoDigits(), applyRelayState(), buildStatus(), buildTelemetry(), isPlaceholder(), matchesSyncAck(), tlsServerName() (+2 more)

### Community 54 - "TemperatureSample"
Cohesion: 0.13
Nodes (11): applyTemperature(), classifyTemperature(), pollTemperature(), restartTemperature(), temperatureError(), TemperatureSample, celsius, status (+3 more)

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

### Community 59 - "ApiRequest"
Cohesion: 0.08
Nodes (9): AccountsController, AlertsController, NotificationsController, ShipmentsController, TripsController, RequirePermission(), ApiRequest, IDEMPOTENT (+1 more)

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
Nodes (17): Bảng S2 chờ số liệu thật, Các mục còn cần xác nhận, Danh sách marker merge — chưa chọn phía, Ghi nhận trước khi làm, Kiểm thử siêu âm và relay offline — 2026-12-05, Kết quả S1–S7, Phát hiện từ kiểm tra tĩnh, Quy trình S1–S7: cách đo, tiêu chí đạt và điều kiện dừng (+9 more)

### Community 64 - "@playwright/test"
Cohesion: 0.14
Nodes (6): @playwright/test@^1.64.1, problems, problems, problems, problems, @playwright/test

### Community 65 - "adminTypes.ts"
Cohesion: 0.12
Nodes (27): BackLink(), Drawer(), DrawerProps, CanhBao, ChuyenLichSu, LoHang, NhatKyHoatDong, TrangThaiXe (+19 more)

### Community 66 - "ColdTrack — Thiết kế backend MVP để duyệt"
Cohesion: 0.17
Nodes (12): 10.1. Simulator demo, 10.2. Chính sách dung lượng tạm thời, 10. Simulator, giữ dữ liệu và giới hạn Free, 11. Vận hành, Storage và kiểm thử, 12. Thứ tự triển khai và điểm duyệt, 13. Nguồn kỹ thuật, 1. Phạm vi và công nghệ, 4. Vòng đời và ghi nghiệp vụ (+4 more)

### Community 67 - "trip-evaluation.integration.test.ts"
Cohesion: 0.13
Nodes (14): evaluate(), EvaluationTestModule, Fixture, fixture(), ORIGINAL_CUSTOMER, ORIGINAL_DRIVER, ready(), request() (+6 more)

### Community 68 - "ColdTrack"
Cohesion: 0.29
Nodes (5): Simulator (3.7), Backend, Chạy frontend web, ColdTrack, Cấu trúc dự án

### Community 69 - "thermal_bar.dart"
Cohesion: 0.13
Nodes (9): _ToolbarButton, build, currentTemp, _fraction, _scaleMax, _scaleMin, targetMax, targetMin (+1 more)

### Community 70 - "mqtt-client.ts"
Cohesion: 0.07
Nodes (27): Clock, RealClock, VirtualClock, base, commandSchema, Firmware, Journal, JournalRecord (+19 more)

### Community 72 - "2. Tài khoản, hồ sơ và quyền"
Cohesion: 0.50
Nodes (4): 2.1. Nguồn quyền, 2.2. Ma trận quyền, 2.3. Ranh giới dữ liệu, 2. Tài khoản, hồ sơ và quyền

### Community 73 - "5. Thời gian, ingest và SD"
Cohesion: 0.50
Nodes (4): 5.1. Định dạng bản tin, 5.2. Pipeline, 5.3. Mất kết nối và SD đầy, 5. Thời gian, ingest và SD

### Community 74 - "DevicesService"
Cohesion: 0.09
Nodes (8): DeviceRelayCommandDto, DevicesQueryDto, DeviceTelemetryQueryDto, DeviceTemperatureConfigDto, DevicesController, DevicesService, Principal, class-transformer

### Community 75 - "AuthContext.tsx"
Cohesion: 0.09
Nodes (32): anonymousUser, AuthContext, AuthContextType, AuthProvider(), open(), ForbiddenPage(), GuestRoute(), allowedPaths (+24 more)

### Community 76 - "dependencies"
Cohesion: 0.13
Nodes (15): dependencies, leaflet@^1.9.4, lucide-react@^1.65.0, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.5, @supabase/supabase-js@2.119.0, tailwindcss@^4.3.3 (+7 more)

### Community 77 - "Luồng hoạt động hiện tại của firmware"
Cohesion: 0.13
Nodes (14): 10. Điều khiển relay / TEC, 11. Cảm biến, 13. Các điểm cần ghi nhận để lập kế hoạch sửa, 1. Cấu trúc, 2. Khởi động — setup(), 4. Chọn Wi-Fi hay SIM7600, 8. Cảnh báo, Cửa (+6 more)

### Community 78 - "bootstrap.ts"
Cohesion: 0.13
Nodes (16): ApiErrorFilter, bootstrap(), apiCorsOptions(), Environment, loadEnvironment(), optionalValue, port, positiveInt (+8 more)

### Community 79 - "api-guard.integration.test.ts"
Cohesion: 0.17
Nodes (5): jose@6.2.17, TestAppModule, fixtureState, GuardFixturesModule, jose

### Community 80 - "web_portal_screen.dart"
Cohesion: 0.09
Nodes (18): build, _canGoBack, _controller, createState, didUpdateWidget, enabled, _errorText, _hasError (+10 more)

### Community 81 - "mqtt-tls.ts"
Cohesion: 0.16
Nodes (21): ingestOptions(), publisherTransport(), LOCAL_HOSTS, MqttServiceRole, parseMqttTlsUrl(), parsePositiveMs(), parseProtocolVersion(), readOptionalCa() (+13 more)

### Community 82 - "trips-api.integration.test.ts"
Cohesion: 0.16
Nodes (14): account(), depart(), Fixture, fixture(), get(), JPEG, PNG, Proof (+6 more)

### Community 85 - "useAuth"
Cohesion: 0.17
Nodes (19): useAuth(), auth, Probe(), FloatingVoiceAssistant(), Header(), Sidebar(), AppLayout(), renderRoute() (+11 more)

### Community 86 - "DemoState"
Cohesion: 0.06
Nodes (7): AdminContextValue, AdminService, DemoState, Value, CustomerService, Value, DriverService

### Community 87 - "approved"
Cohesion: 0.09
Nodes (27): 11.1 Quy ước dữ liệu và giao dịch, 11.2 Hợp đồng HTTP API tối thiểu, 11.4 Tính liên tục và vòng đời cảnh báo, 11.5 Lệnh, outbox và cấu hình hiệu lực, 11.6 Hoàn thành chuyến và bằng chứng giao nhận, 11.7 Đọc dữ liệu, RLS và bí mật, 11.8 Tổng hợp, dung lượng và tác vụ nền, 11.9 Nghiệm thu bổ sung (+19 more)

### Community 88 - "DB"
Cohesion: 0.13
Nodes (10): AssignShipmentDto, CreateShipmentDto, RejectShipmentDto, ShipmentVersionDto, UpdateShipmentDto, isUnique(), Principal, Shipment (+2 more)

### Community 89 - "shipments-api.integration.test.ts"
Cohesion: 0.24
Nodes (9): account(), create(), move(), pending(), request(), Resources, resources(), Shipment (+1 more)

### Community 90 - "intent-classifier.ts"
Cohesion: 0.09
Nodes (31): VoiceQueryDto, AssistantService, Principal, shortCode(), toNum(), AssistantIntent, ClassifierSource, classifyIntent() (+23 more)

### Community 91 - "mosquitto"
Cohesion: 0.20
Nodes (9): container_name, image, ports, restart, volumes, services, mosquitto, volumes (+1 more)

### Community 92 - "rollup.integration.test.ts"
Cohesion: 0.19
Nodes (7): Fixture, Options, scan(), start(), stop(), until(), Worker

### Community 93 - "BE-0-thiet-ke-backend-coldtrack.md"
Cohesion: 0.18
Nodes (9): 1. Phạm vi và thông số, 2. Kiến trúc và phân quyền, 3. Schema tối thiểu, 5. API BE-2 và tổng tắt tay, 6. Đồng bộ lô/chuyến, 7. Ingest, cảnh báo và gửi bù, 8. Đánh giá, tổng hợp và vận hành, 9. Nghiệm thu v0.5 (+1 more)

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

### Community 105 - "LandingPage.tsx"
Cohesion: 0.25
Nodes (11): Identity(), setup(), LandingLogo(), LandingPage(), ClosingSection(), LandingFooter(), LandingHeader(), LandingLoadMessage() (+3 more)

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
Cohesion: 0.07
Nodes (30): AccountsModule, Principal, AppModule, createApi(), AssistantModule, DevicesModule, HealthModule, CreateRelayCommandDto (+22 more)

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
Cohesion: 0.32
Nodes (9): formatDateTimeVi(), formatTimeOnlyVi(), LiveDevicesPanel(), LiveTemperatureChart(), Telemetry, pickPreferredDevice(), DEMO_ROUTE_COORDINATES, nextSimulatedPoint() (+1 more)

### Community 115 - "Config"
Cohesion: 0.40
Nodes (5): Config, setpoint, tempCritical, tempMax, tempMin

### Community 116 - "ref_node_crypto"
Cohesion: 0.04
Nodes (51): MOSQUITTO_HASH_ITERATIONS, brokerConfig, databaseAddress, db, deviceFile, envFile, passwordPath, root (+43 more)

### Community 117 - "Publisher"
Cohesion: 0.22
Nodes (5): Command, Event, publishCommand(), Publisher, Transport

### Community 118 - "simulator"
Cohesion: 0.40
Nodes (5): simulator, env_file, init, restart, volumes

### Community 120 - "NguoiDung"
Cohesion: 0.14
Nodes (4): AuthService, NguoiDung, CustomerRepository, DriverRepository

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
Cohesion: 0.11
Nodes (37): 12. Thời gian và trạng thái, 3. loop() và các tác vụ, 5. Kết nối MQTT, 6. Luồng telemetry, 7. SD: ghi và đồng bộ, 9. Lệnh command, cfg đọc/ghi và khóa, Các hàm trong main.cpp (+29 more)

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
Cohesion: 0.08
Nodes (12): connectMqtt(), encode(), halt(), loop(), NamedTlsClient, onMessage(), publishOnce(), reserveSession() (+4 more)

### Community 139 - "publisher.integration.test.ts"
Cohesion: 0.15
Nodes (10): RelayCommandsModule, account(), Command, Fixture, fixture(), ORIGINAL_DRIVER_PERMISSIONS, RelayTestModule, request() (+2 more)

### Community 140 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, preview, test, typecheck

### Community 141 - "TripEvaluation"
Cohesion: 0.17
Nodes (7): shutdown(), TripEvaluation, evaluateLockedTrip(), EvaluationQuery, Metrics, pool, worker

### Community 143 - "MQTT test implementation plan"
Cohesion: 0.50
Nodes (3): Commands for the user only — NOT executed, MQTT test implementation plan, Reproduce offline checks

### Community 144 - "LandingSections.tsx"
Cohesion: 0.14
Nodes (29): Badge(), BadgeProps, BadgeVariant, getVariantFromStatus(), variantStyles, landingContent, ArchitectureNode(), ComparisonItem() (+21 more)

### Community 145 - "4. MQTT và firmware"
Cohesion: 0.50
Nodes (4): 4.1 Dải nhiệt, 4.2 Relay tay, 4.3 Telemetry và giờ, 4. MQTT và firmware

### Community 146 - "environment"
Cohesion: 0.33
Nodes (6): environment, CORS_ORIGINS, PORT, SUPABASE_JWT_ISSUER, SUPABASE_JWT_SECRET, SUPABASE_URL

### Community 147 - "voice_service.dart"
Cohesion: 0.08
Nodes (16): dispose, _errorMessage, init, _initialized, _isListening, _isSpeaking, _partialTranscript, speakScopedResponse (+8 more)

### Community 148 - "adminService.ts"
Cohesion: 0.09
Nodes (36): ADMIN_MOCK_OPTIONS, createAdminMockData(), CUSTOMER_HISTORY_OWNERS, customerMockConfig(), initialCustomerSettings(), MOCK_CANH_BAO, MOCK_LICH_SU, MOCK_LO_HANG (+28 more)

### Community 149 - "simulator.integration.test.ts"
Cohesion: 0.04
Nodes (35): AlertsModule, ApiModule, configureApi(), ApiExceptionFilter, errorStatus, signal, toRealtimeSignal(), @nestjs/core@12.4.2 (+27 more)

### Community 150 - "voice_assistant_panel.dart"
Cohesion: 0.09
Nodes (21): VoiceQueryResponse, api, build, _confirmingAction, createState, dispose, _errorText, _executePendingAction (+13 more)

### Community 151 - "app_config.dart"
Cohesion: 0.11
Nodes (14): apiBaseUrl, _defaultApiUrl, defaults, _defaultSupabaseKey, _defaultSupabaseUrl, _kApiUrlKey, kDemoMode, _kSupabaseKeyKey (+6 more)

### Community 152 - "temperature_rules.dart"
Cohesion: 0.12
Nodes (15): commandFailureReasonVi, commandStatusVi, configStatusVi, exceed, formatDateTimeVi, formatRangeVi, formatTempVi, formatTimeShortVi (+7 more)

### Community 153 - "ingest"
Cohesion: 0.33
Nodes (6): depends_on, env_file, init, restart, volumes, ingest

### Community 154 - "3. ERD"
Cohesion: 0.67
Nodes (3): 3.1. Tài khoản và phân quyền, 3.2. Vận chuyển, dữ liệu và điều khiển, 3. ERD

### Community 155 - "screens_widget_test.dart"
Cohesion: 0.12
Nodes (6): ApiService, VoiceService, fakeApi, main, voice, main

### Community 156 - "9. GPS và Realtime"
Cohesion: 0.67
Nodes (3): 9.1. Chính sách GPS đề xuất để duyệt, 9.2. Cơ chế realtime, 9. GPS và Realtime

### Community 157 - "check-mqtt-local.ts"
Cohesion: 0.31
Nodes (8): args, ca, caPath, loadEnvFile(), probe(), runCheck(), runWatch(), watchMode

### Community 163 - "Reading"
Cohesion: 0.20
Nodes (10): Reading, alert, door, gpsFix, hum, lon, speed, tec (+2 more)

### Community 164 - "analysis_options.yaml"
Cohesion: 0.33
Nodes (5): analyzer, exclude, include, linter, rules

### Community 179 - "react"
Cohesion: 0.13
Nodes (37): validateEmail(), ErrorNotice(), Panel(), SaveButton(), ThermalScale(), AuthButton(), AuthField(), AuthMessage() (+29 more)

### Community 183 - "trips.service.ts"
Cohesion: 0.13
Nodes (13): TripGpsPointDto, TripNotesDto, TripProofDto, TripVersionDto, Principal, MAX_PROOF_BYTES, PROOF_UPLOAD, ProofUpload() (+5 more)

## Knowledge Gaps
- **431 isolated node(s):** `accessToken`, `ackId`, `acknowledgedAt`, `acks`, `activeTrip` (+426 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1613 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **48 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `online()` connect `Cold-chain ESP32 firmware (phần 1: ESP32 + MQTT)` to `BE-0: Đặc tả thiết kế backend ColdTrack`, `BE-0: Đặc tả thiết kế backend ColdTrack`, `publisher.integration.test.ts`, `pending`, `main.cpp`?**
  _High betweenness centrality (0.126) - this node is a cross-community bridge._
- **What connects `accessToken`, `ackId`, `acknowledgedAt` to the rest of the system?**
  _431 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `mobileApi.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06815968841285297 - nodes in this community are weakly interconnected._
- **Why does `alert()` connect `Cold-chain ESP32 firmware (phần 1: ESP32 + MQTT)` to `trip-evaluation.integration.test.ts`, `main.cpp`?**
  _High betweenness centrality (0.116) - this node is a cross-community bridge._
- **Should `BE-0: Đặc tả thiết kế backend ColdTrack` be split into smaller, more focused modules?**
  _Cohesion score 0.1 - nodes in this community are weakly interconnected._
- **Why does `6. Luồng telemetry` connect `main.cpp` to `Cold-chain ESP32 firmware (phần 1: ESP32 + MQTT)`, `Luồng hoạt động hiện tại của firmware`?**
  _High betweenness centrality (0.115) - this node is a cross-community bridge._
- **Should `adminApiService.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07211538461538461 - nodes in this community are weakly interconnected._