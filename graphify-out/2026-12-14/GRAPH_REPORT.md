# Graph Report - DoAnTotNghiep  (2026-12-14)

## Corpus Check
- 396 files · ~291,118 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 47 file(s) not represented in the graph (top: (none) 12, .css 8, .xml 7)

## Summary
- 3389 nodes · 7879 edges · 219 communities (132 shown, 87 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 150 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `9985f291`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- mobileApi.ts
- TripVersionDto
- BE-0: Đặc tả thiết kế backend ColdTrack
- adminApiService.ts
- ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.4
- ColdTrack Backend
- Product Interface Rules
- environment
- ShipmentsService
- Driver Implementation Handoff
- ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.3
- coldtrack_models.dart
- Frontend TypeScript Configuration
- TripEvaluation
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
- ApprovalPage.tsx
- driverTypes.ts
- login_screen.dart
- React Lint Rules
- Demo Environment Flags
- Cold Chain Architecture
- devicesApi.ts
- accounts.service.ts
- BE-0: Đặc tả thiết kế backend ColdTrack
- MutationDto
- asService
- ct001_live.cpp
- schema.ts
- State
- api_service.dart
- useAuth
- .resolve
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
- AuthContext.tsx
- dependencies
- Luồng hoạt động hiện tại của firmware
- bootstrap.ts
- dependencies
- web_portal_screen.dart
- mqtt-tls.ts
- trips-api.integration.test.ts
- 2026-12-06-mqtt-test-temp.md
- App.tsx
- DoorSample
- approved
- DB
- app_config.dart
- intent-classifier.ts
- mosquitto
- rollup.integration.test.ts
- LiveDevicesPanel.tsx
- DevicesService
- AppLayout.tsx
- Lightning Favicon Asset
- Reusable Icon Sprite
- Layered Hero Illustration
- React Branding Asset
- Vite Branding Asset
- scripts
- AlertEngine
- compilerOptions
- Thử Wi-Fi riêng — 2026-12-05
- AlertsService
- Các bước
- api
- BE-1-BE-3-implementation-plan.md
- @nestjs/common
- tsconfig.build.json
- .prettierrc.json
- tsconfig.test.json
- scripts
- Publisher
- vitest
- ref_node_crypto
- tripRouteApi.ts
- simulator
- DatabaseLifecycle
- NguoiDung
- volumes
- driver_trip_screen.dart
- dependencies
- online
- 11. Bổ sung thiết kế để triển khai
- coldtrack-web/package.json
- ProtectedRoute.tsx
- Cold-chain ESP32 firmware (phần 1: ESP32 + MQTT)
- 2026-12-05-wifi-test.md
- 2026-12-05-real-device-provisioning.md
- gen-certs.sh script
- test-tls.sh
- schemas.ts
- ingest/src/main.ts
- scripts
- 11. Bổ sung thiết kế để triển khai
- check-mqtt-local.ts
- MQTT test implementation plan
- LandingSections.tsx
- api/src/main.ts
- environment
- voice_service.dart
- vite.config.ts
- alert-engine.integration.test.ts
- voice_assistant_panel.dart
- api-guard.integration.test.ts
- temperature_rules.dart
- ingest
- haversineDistanceKm
- screens_widget_test.dart
- transport.ts
- online
- check-ui-fixes.mjs
- NamedTlsClient
- analysis_options.yaml
- MainActivity.kt
- coldtrack_mobile
- ShipmentPages.tsx
- ApiError

## God Nodes (most connected - your core abstractions)
1. `ApiRequest` - 68 edges
2. `ApiError` - 66 edges
3. `scripts` - 63 edges
4. `react` - 62 edges
5. `RequirePermission()` - 59 edges
6. `asService()` - 52 edges
7. `@nestjs/common` - 45 edges
8. `StatePanel()` - 43 edges
9. `numberVi()` - 43 edges
10. `pg` - 43 edges

## Surprising Connections (you probably didn't know these)
- `5.1 Topic` --references--> `online()`  [INFERRED]
  BE-0-backend-spec-review.md → coldtrack-be/test/trip-segments.integration.test.ts
- `11.3 Thời gian, gửi bù và phân chuyến` --references--> `online()`  [INFERRED]
  BE-0-backend-spec-v0.3.md → coldtrack-be/test/trip-segments.integration.test.ts
- `5.1 Topic` --references--> `online()`  [INFERRED]
  BE-0-backend-spec-v0.3.md → coldtrack-be/test/trip-segments.integration.test.ts
- `11.2 Hợp đồng HTTP API tối thiểu` --references--> `approved()`  [INFERRED]
  BE-0-backend-spec-v0.3.md → coldtrack-be/test/shipments-api.integration.test.ts
- `11.3 Thời gian, gửi bù và phân chuyến` --references--> `online()`  [INFERRED]
  BE-0-backend-spec-review.md → coldtrack-be/test/trip-segments.integration.test.ts

## Import Cycles
- None detected.

## Communities (219 total, 87 thin omitted)

### Community 0 - "mobileApi.ts"
Cohesion: 0.07
Nodes (61): CustomerShipmentCard(), MobileCustomerViewProps, DriverAlertCard(), DriverHeroCard(), DriverSensorGrid(), DriverShipmentInfoCard(), formatUltrasonicDriverLabel(), MobileDriverView() (+53 more)

### Community 1 - "TripVersionDto"
Cohesion: 0.14
Nodes (5): TripGpsPointDto, TripNotesDto, TripProofDto, TripVersionDto, TripsController

### Community 2 - "BE-0: Đặc tả thiết kế backend ColdTrack"
Cohesion: 0.15
Nodes (13): 0. Giả định và giá trị khởi đầu, 10. Chờ xác nhận, 12. Quyết định chờ chủ đồ án, 13. Đối chiếu rà soát, 14. Nghiệm thu bổ sung v0.4, 1. Kiến trúc và ranh giới truy cập, 2. ERD, 4. Ma trận quyền (+5 more)

### Community 3 - "adminApiService.ts"
Cohesion: 0.10
Nodes (38): ApiAlertRow, ApiAuditLogRow, ApiAuditLogsResponse, ApiDriverRow, ApiTripRow, createAdminApiService(), mapAlertSeverityVi(), mapAlertTitleVi() (+30 more)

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

### Community 9 - "Driver Implementation Handoff"
Cohesion: 0.09
Nodes (8): B4 — Tài xế ColdTrack Web, datChuan, DRIVER_HISTORY_OWNERS, DRIVER_RESOURCE_IDS, DriverProvider, DriverRepository, DriverService, trangThaiNhietDo

### Community 10 - "ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.3"
Cohesion: 0.14
Nodes (14): BE-1 — Nền dữ liệu, quyền và môi trường, BE-2 — API nghiệp vụ, transaction và lệnh, BE-3 — Ingest, firmware contract, cảnh báo và demo đầu-cuối, C1. Mosquitto xác thực thế nào?, C2. Đồng bộ trạng thái máy nén, C3. Ingest chạy ở đâu, chi phí và rủi ro?, C4. Realtime: bảng, kênh và kết nối, C5. Công cụ truy vấn và chống lệch schema (+6 more)

### Community 11 - "coldtrack_models.dart"
Cohesion: 0.02
Nodes (96): accessToken, ackId, acknowledgedAt, acks, activeTrip, AlertItem, alerts, allowed (+88 more)

### Community 12 - "Frontend TypeScript Configuration"
Cohesion: 0.10
Nodes (19): compilerOptions, allowArbitraryExtensions, allowImportingTsExtensions, erasableSyntaxOnly, jsx, lib, module, moduleDetection (+11 more)

### Community 13 - "TripEvaluation"
Cohesion: 0.17
Nodes (7): shutdown(), TripEvaluation, evaluateLockedTrip(), EvaluationQuery, Metrics, pool, worker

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
Cohesion: 0.11
Nodes (17): 0. Giả định và giá trị khởi đầu, 10. Chờ xác nhận, 12. Phiếu rà soát của chủ đồ án, 1. Kiến trúc và ranh giới truy cập, 2. ERD, 4. Ma trận quyền, 5.1 Topic, 5.2 Payload telemetry (+9 more)

### Community 23 - "RelayController"
Cohesion: 0.09
Nodes (23): AckRecord, ackId, commandId, hasRetryAfter, reason, result, retryAfterSeconds, RelayController (+15 more)

### Community 24 - "Project Setup Guide"
Cohesion: 0.25
Nodes (6): Oxlint, React, React + TypeScript + Vite, SWC, TypeScript, Vite

### Community 25 - ".create"
Cohesion: 0.11
Nodes (3): CreateRelayCommandDto, RelayCommandsController, RelayCommandsService

### Community 27 - "ApprovalPage.tsx"
Cohesion: 0.12
Nodes (15): BackLink(), DataGate(), setup(), AlertsPage(), ApprovalPage(), DriversPage(), LogsPage(), renderRoute() (+7 more)

### Community 28 - "driverTypes.ts"
Cohesion: 0.07
Nodes (45): ADMIN_MOCK_OPTIONS, MOCK_CANH_BAO, MOCK_LICH_SU, MOCK_LO_HANG, MOCK_NHAT_KY, MOCK_THONG_KE, MOCK_XE, SAN_PHAM_DONG_LANH (+37 more)

### Community 29 - "login_screen.dart"
Cohesion: 0.07
Nodes (24): ServerConfig, _bootstrap, _bootstrapping, build, _config, createState, initState, main (+16 more)

### Community 30 - "React Lint Rules"
Cohesion: 0.33
Nodes (5): plugins, rules, react/only-export-components, react/rules-of-hooks, $schema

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
Cohesion: 0.15
Nodes (13): 0. Giả định và giá trị khởi đầu, 10. Chờ xác nhận, 12. Quyết định chờ chủ đồ án, 13. Đối chiếu rà soát, 14. Nghiệm thu bổ sung v0.3, 1. Kiến trúc và ranh giới truy cập, 2. ERD, 4. Ma trận quyền (+5 more)

### Community 38 - "asService"
Cohesion: 0.13
Nodes (4): AccountsService, isUniqueConflict(), asService(), canonicalJson()

### Community 39 - "ct001_live.cpp"
Cohesion: 0.13
Nodes (13): applyRelayPin(), connectMqtt(), encode(), loop(), monotonicMs(), onMessage(), publishControlEvent(), publishPendingAck() (+5 more)

### Community 40 - "schema.ts"
Cohesion: 0.04
Nodes (44): AccountAccess, AccountInvitations, AlertEngineState, AlertEvents, Alerts, AuditLogs, CustomerShipmentsView, CustomerTripsView (+36 more)

### Community 41 - "State"
Cohesion: 0.17
Nodes (14): ColdTrackApp, _ColdTrackAppState, CustomerShipmentsScreen, _CustomerShipmentsScreenState, DriverTripScreen, _DriverTripScreenState, LoginScreen, _LoginScreenState (+6 more)

### Community 42 - "api_service.dart"
Cohesion: 0.05
Nodes (34): accessToken, acknowledgeAlert, ApiException, baseUrl, _client, code, departTrip, fetchMySummaryRaw (+26 more)

### Community 44 - "useAuth"
Cohesion: 0.19
Nodes (12): useAuth(), auth, Probe(), Identity(), setup(), BeforeInstallPromptEvent, MobileAppPage(), MobileCustomerView() (+4 more)

### Community 45 - ".resolve"
Cohesion: 0.07
Nodes (13): AlertsQueryDto, AlertVersionDto, NotificationsQueryDto, ReadNotificationDto, ResolveAlertDto, AlertsController, NotificationsController, DeviceRelayCommandDto (+5 more)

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

### Community 51 - "AuthPages.tsx"
Cohesion: 0.13
Nodes (17): AuthService, AuthFormKind, AuthFormValues, PASSWORD_HELP, valid, validateAuthForm(), validatePassword(), AuthHeading() (+9 more)

### Community 52 - "manager_trips_screen.dart"
Cohesion: 0.06
Nodes (30): CustomerSummary, ManagerSummary, api, build, _buildShipmentCard, createState, _error, initialSummary (+22 more)

### Community 53 - "mqtt_test_protocol.h"
Cohesion: 0.17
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
Cohesion: 0.10
Nodes (7): AccountsController, AssistantController, DevicesController, ShipmentsController, RequirePermission(), ApiRequest, IDEMPOTENT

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
Cohesion: 0.08
Nodes (42): createAdminMockData(), CUSTOMER_HISTORY_OWNERS, customerMockConfig(), initialCustomerSettings(), ChuyenLichSu, buildProductCatalog(), findProductStandard(), PRODUCT_CATEGORIES (+34 more)

### Community 66 - "ColdTrack — Thiết kế backend MVP để duyệt"
Cohesion: 0.11
Nodes (18): 10.1. Simulator demo, 10.2. Chính sách dung lượng tạm thời, 10. Simulator, giữ dữ liệu và giới hạn Free, 11. Vận hành, Storage và kiểm thử, 12. Thứ tự triển khai và điểm duyệt, 13. Nguồn kỹ thuật, 1. Phạm vi và công nghệ, 3.1. Tài khoản và phân quyền (+10 more)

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
Nodes (26): Clock, RealClock, VirtualClock, base, commandSchema, Firmware, Journal, JournalRecord (+18 more)

### Community 72 - "2. Tài khoản, hồ sơ và quyền"
Cohesion: 0.50
Nodes (4): 2.1. Nguồn quyền, 2.2. Ma trận quyền, 2.3. Ranh giới dữ liệu, 2. Tài khoản, hồ sơ và quyền

### Community 73 - "5. Thời gian, ingest và SD"
Cohesion: 0.50
Nodes (4): 5.1. Định dạng bản tin, 5.2. Pipeline, 5.3. Mất kết nối và SD đầy, 5. Thời gian, ingest và SD

### Community 75 - "AuthContext.tsx"
Cohesion: 0.18
Nodes (18): anonymousUser, AuthContext, AuthContextType, AuthProvider(), AuthError, isDemoAuth(), isMobileAppClient(), loadSessionUser() (+10 more)

### Community 76 - "dependencies"
Cohesion: 0.15
Nodes (13): dependencies, leaflet@^1.9.4, lucide-react@^1.65.0, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.5, @supabase/supabase-js@2.119.0, tailwindcss@^4.3.3 (+5 more)

### Community 77 - "Luồng hoạt động hiện tại của firmware"
Cohesion: 0.08
Nodes (23): 10. Điều khiển relay / TEC, 11. Cảm biến, 13. Các điểm cần ghi nhận để lập kế hoạch sửa, 1. Cấu trúc, 2. Khởi động — setup(), 3. loop() và các tác vụ, 4. Chọn Wi-Fi hay SIM7600, 7. SD: ghi và đồng bộ (+15 more)

### Community 78 - "bootstrap.ts"
Cohesion: 0.16
Nodes (12): ApiErrorFilter, bootstrap(), Environment, loadEnvironment(), optionalValue, port, positiveInt, schema (+4 more)

### Community 79 - "dependencies"
Cohesion: 0.08
Nodes (24): dependencies, class-transformer@0.5.1, class-validator@0.15.1, dotenv@18.0.10, helmet@8.3.0, jose@6.2.17, kysely@0.29.8, mqtt@5.16.1 (+16 more)

### Community 80 - "web_portal_screen.dart"
Cohesion: 0.09
Nodes (18): build, _canGoBack, _controller, createState, didUpdateWidget, enabled, _errorText, _hasError (+10 more)

### Community 81 - "mqtt-tls.ts"
Cohesion: 0.17
Nodes (18): LOCAL_HOSTS, MqttServiceRole, parseMqttTlsUrl(), parsePositiveMs(), parseProtocolVersion(), readOptionalCa(), ResolvedServiceMqtt, resolveServiceMqttConfig() (+10 more)

### Community 82 - "trips-api.integration.test.ts"
Cohesion: 0.16
Nodes (14): account(), depart(), Fixture, fixture(), get(), JPEG, PNG, Proof (+6 more)

### Community 85 - "App.tsx"
Cohesion: 0.17
Nodes (23): App(), HomeRedirect(), OverviewAlias(), RootRoute(), NotFoundPage(), ForgotPasswordPage(), CreateShipmentPage(), change() (+15 more)

### Community 86 - "DoorSample"
Cohesion: 0.21
Nodes (10): applyDoor(), classifyDoorDistance(), doorError(), DoorSample, distanceCm, doorOpen, status, valid (+2 more)

### Community 87 - "approved"
Cohesion: 0.11
Nodes (23): 11.1 Quy ước dữ liệu và giao dịch, 11.2 Hợp đồng HTTP API tối thiểu, 11.4 Tính liên tục và vòng đời cảnh báo, 11.5 Lệnh, outbox và cấu hình hiệu lực, 11.6 Hoàn thành chuyến và bằng chứng giao nhận, 11.7 Đọc dữ liệu, RLS và bí mật, 11.8 Tổng hợp, dung lượng và tác vụ nền, 11.9 Nghiệm thu bổ sung (+15 more)

### Community 88 - "DB"
Cohesion: 0.13
Nodes (13): AssignShipmentDto, CreateShipmentDto, RejectShipmentDto, ShipmentVersionDto, UpdateShipmentDto, ShipmentsModule, Principal, Shipment (+5 more)

### Community 89 - "app_config.dart"
Cohesion: 0.11
Nodes (14): apiBaseUrl, _defaultApiUrl, defaults, _defaultSupabaseKey, _defaultSupabaseUrl, _kApiUrlKey, kDemoMode, _kSupabaseKeyKey (+6 more)

### Community 90 - "intent-classifier.ts"
Cohesion: 0.07
Nodes (38): VoiceQueryDto, AssistantService, Principal, shortCode(), toNum(), AssistantIntent, ClassifierSource, classifyIntent() (+30 more)

### Community 91 - "mosquitto"
Cohesion: 0.20
Nodes (9): container_name, image, ports, restart, volumes, services, mosquitto, volumes (+1 more)

### Community 92 - "rollup.integration.test.ts"
Cohesion: 0.19
Nodes (7): Fixture, Options, scan(), start(), stop(), until(), Worker

### Community 93 - "LiveDevicesPanel.tsx"
Cohesion: 0.19
Nodes (16): formatDateTimeVi(), formatDistanceCmVi(), formatDoorSensorStatusLabel(), formatTimeOnlyVi(), LiveDevicesPanel(), LiveTemperatureChart(), Badge(), BadgeProps (+8 more)

### Community 95 - "AppLayout.tsx"
Cohesion: 0.25
Nodes (10): FieldProps, FloatingVoiceAssistant(), SummaryMeta, Header(), Sidebar(), AppLayout(), useOptionalAdmin(), useOptionalCustomer() (+2 more)

### Community 101 - "scripts"
Cohesion: 0.03
Nodes (63): scripts, build, check:local, check:mqtt, check:mqtt-cloud, cloud:down, cloud:up, db:migration (+55 more)

### Community 102 - "AlertEngine"
Cohesion: 0.13
Nodes (13): Alert, AlertEngine, Config, Log, micros(), Reading, Rule, rules (+5 more)

### Community 103 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, emitDecoratorMetadata, esModuleInterop, experimentalDecorators, forceConsistentCasingInFileNames, module, moduleResolution, outDir (+8 more)

### Community 104 - "Thử Wi-Fi riêng — 2026-12-05"
Cohesion: 0.29
Nodes (6): Build, File thay đổi, Lệnh để người dùng chạy sau — chưa thực thi nạp, Môi trường thử, Sao lưu và xung đột, Thử Wi-Fi riêng — 2026-12-05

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
Cohesion: 0.08
Nodes (31): Principal, AppModule, createApi(), AssistantModule, DevicesModule, Principal, HealthController, HealthModule (+23 more)

### Community 110 - "tsconfig.build.json"
Cohesion: 0.50
Nodes (3): exclude, extends, ./tsconfig.json

### Community 112 - "tsconfig.test.json"
Cohesion: 0.25
Nodes (7): compilerOptions, outDir, sourceMap, exclude, extends, include, ./tsconfig.json

### Community 113 - "scripts"
Cohesion: 0.25
Nodes (7): name, private, scripts, build, lint, start, test

### Community 114 - "Publisher"
Cohesion: 0.20
Nodes (6): Command, Event, publishCommand(), Publisher, publisherTransport(), Transport

### Community 115 - "vitest"
Cohesion: 0.20
Nodes (8): open(), open(), authService, createMockAuthService(), setup(), AUTH_MOCK, MOCK_USERS, vitest

### Community 116 - "ref_node_crypto"
Cohesion: 0.02
Nodes (95): RelayCommandsModule, TemperatureConfigsModule, TripsModule, ApiModule, errorStatus, signal, toRealtimeSignal(), device (+87 more)

### Community 117 - "tripRouteApi.ts"
Cohesion: 0.14
Nodes (26): createEndpointDivIcon(), createVehicleDivIcon(), OSM_ATTRIBUTION, OSM_TILE_URL, DEFAULT_CENTER, formatDateTimeVi(), RealtimeDeviceMapProps, RealtimeTrailPoint (+18 more)

### Community 118 - "simulator"
Cohesion: 0.40
Nodes (5): simulator, env_file, init, restart, volumes

### Community 120 - "NguoiDung"
Cohesion: 0.20
Nodes (4): NguoiDung, Settings, CustomerRepository, DriverRepository

### Community 121 - "volumes"
Cohesion: 0.33
Nodes (6): volumes, mqtt-data, simulator-01, simulator-02, simulator-03, simulator-04

### Community 123 - "driver_trip_screen.dart"
Cohesion: 0.07
Nodes (23): DriverSummary, _ackAlert, api, build, _buildAlertCard, _buildEmptyTrip, _buildHeroCard, _buildSensorGrid (+15 more)

### Community 124 - "dependencies"
Cohesion: 0.07
Nodes (26): dependencies, cupertino_icons, flutter, flutter_tts, http, intl, material_ui, shared_preferences (+18 more)

### Community 125 - "online"
Cohesion: 0.29
Nodes (7): 5.1 Topic, 5.2 Payload telemetry, 5.3 Sync ACK, 5.4 Lệnh điều khiển, 5.5 Time-sync, 5.6 Quyền ACL (Mosquitto), 5. Hợp đồng MQTT

### Community 126 - "11. Bổ sung thiết kế để triển khai"
Cohesion: 0.20
Nodes (10): 11.4 Tính liên tục và vòng đời cảnh báo, 11.5.1 Thoát manual_off và ưu tiên firmware (F1/F12), 11.5.2 Tổng ngân sách off mỗi chuyến (F2), 11.5.3 Phục hồi control_seq khi hỏng flash/thay thiết bị (F10), 11.5 Lệnh, outbox và cấu hình hiệu lực, 11.6 Hoàn thành chuyến, độ phủ và bằng chứng giao nhận, 11.7 Đọc dữ liệu, RLS và bí mật, 11.8 Tổng hợp, dung lượng và tác vụ nền (+2 more)

### Community 127 - "coldtrack-web/package.json"
Cohesion: 0.12
Nodes (21): devDependencies, jsdom@^29.1.1, oxlint@^1.89.0, @testing-library/react@^16.3.3, @testing-library/user-event@^14.6.8, @types/node@^24.19.2, @types/react@^19.3.0, @types/react-dom@^19.3.0 (+13 more)

### Community 128 - "ProtectedRoute.tsx"
Cohesion: 0.25
Nodes (8): ForbiddenPage(), GuestRoute(), allowedPaths, postLoginDestination(), ProtectedRoute(), ProtectedRouteProps, roleHome(), VaiTro

### Community 129 - "Cold-chain ESP32 firmware (phần 1: ESP32 + MQTT)"
Cohesion: 0.22
Nodes (8): alert(), 6. Luồng telemetry, 1. Chạy Mosquitto, 2. Đấu nối (ESP32 DevKit V1), 3. Topic MQTT, 4. Test, 5. Lưu ý, Cold-chain ESP32 firmware (phần 1: ESP32 + MQTT)

### Community 137 - "schemas.ts"
Cohesion: 0.06
Nodes (40): canonical(), Drop, hash(), Ingest, Log, CommandAck, commandAckSchema, DeviceEvent (+32 more)

### Community 139 - "ingest/src/main.ts"
Cohesion: 0.19
Nodes (8): client, env, ingest, pending, pool, transport, ingestOptions(), publishSyncAck()

### Community 140 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, preview, test, typecheck

### Community 141 - "11. Bổ sung thiết kế để triển khai"
Cohesion: 0.22
Nodes (9): 11.2 Hợp đồng HTTP API tối thiểu, 11.3 Thời gian, gửi bù và phân chuyến, 11.4 Tính liên tục và vòng đời cảnh báo, 11.5 Lệnh, outbox và cấu hình hiệu lực, 11.6 Hoàn thành chuyến, độ phủ và bằng chứng giao nhận, 11.7 Đọc dữ liệu, RLS và bí mật, 11.8 Tổng hợp, dung lượng và tác vụ nền, 11.9 Nghiệm thu bổ sung (+1 more)

### Community 142 - "check-mqtt-local.ts"
Cohesion: 0.31
Nodes (9): safeMqttErrorCode(), args, ca, caPath, loadEnvFile(), probe(), runCheck(), runWatch() (+1 more)

### Community 143 - "MQTT test implementation plan"
Cohesion: 0.50
Nodes (3): Commands for the user only — NOT executed, MQTT test implementation plan, Reproduce offline checks

### Community 144 - "LandingSections.tsx"
Cohesion: 0.11
Nodes (42): landingContent, LANDING_MOCK_OPTIONS, LANDING_TESTIMONIALS, landingMockPresets(), landingMockRecords(), PublicMilestone, PublicTracking, Testimonial (+34 more)

### Community 145 - "api/src/main.ts"
Cohesion: 0.32
Nodes (5): apiCorsOptions(), app, corsFromEntrypoint(), enableCors, headers

### Community 146 - "environment"
Cohesion: 0.33
Nodes (6): environment, CORS_ORIGINS, PORT, SUPABASE_JWT_ISSUER, SUPABASE_JWT_SECRET, SUPABASE_URL

### Community 147 - "voice_service.dart"
Cohesion: 0.07
Nodes (18): dispose, _errorMessage, init, _initialized, _isListening, _isSpeaking, _partialTranscript, speakScopedResponse (+10 more)

### Community 148 - "vite.config.ts"
Cohesion: 0.22
Nodes (7): @tailwindcss/vite@^4.3.3, vite@^8.3.5, @vitejs/plugin-react@^6.1.2, checkoutKey, @tailwindcss/vite, vite, @vitejs/plugin-react

### Community 149 - "alert-engine.integration.test.ts"
Cohesion: 0.07
Nodes (17): AlertsModule, configureApi(), ApiExceptionFilter, EngineTestModule, Fixture, SampleOptions, scan(), start() (+9 more)

### Community 150 - "voice_assistant_panel.dart"
Cohesion: 0.09
Nodes (19): VoiceQueryResponse, api, build, _confirmingAction, createState, dispose, _errorText, _executePendingAction (+11 more)

### Community 151 - "api-guard.integration.test.ts"
Cohesion: 0.07
Nodes (16): AccountsModule, ALGORITHMS, JwtVerifier, body, createUser, query, service, tx (+8 more)

### Community 152 - "temperature_rules.dart"
Cohesion: 0.12
Nodes (15): commandFailureReasonVi, commandStatusVi, configStatusVi, exceed, formatDateTimeVi, formatRangeVi, formatTempVi, formatTimeShortVi (+7 more)

### Community 153 - "ingest"
Cohesion: 0.33
Nodes (6): depends_on, env_file, init, restart, volumes, ingest

### Community 154 - "haversineDistanceKm"
Cohesion: 0.62
Nodes (4): calculateRouteDistanceKm(), filterStationaryPoints(), haversineDistanceKm(), toRadians()

### Community 155 - "screens_widget_test.dart"
Cohesion: 0.13
Nodes (5): ApiService, fakeApi, main, voice, main

### Community 157 - "online"
Cohesion: 0.14
Nodes (14): 11.3 Thời gian, gửi bù và phân chuyến, 11.3 Thời gian, gửi bù và phân chuyến, 5.1 Topic, 5.2 Payload telemetry, 5.3 Sync ACK, 5.4 Lệnh điều khiển, 5.5 Time-sync, 5.6 Quyền ACL (Mosquitto) (+6 more)

### Community 164 - "analysis_options.yaml"
Cohesion: 0.33
Nodes (5): analyzer, exclude, include, linter, rules

### Community 179 - "ShipmentPages.tsx"
Cohesion: 0.12
Nodes (79): validateEmail(), Chart(), DataTable(), ErrorNotice(), Filters(), KeyValues(), PageHeading(), Panel() (+71 more)

### Community 183 - "ApiError"
Cohesion: 0.18
Nodes (5): TripsService, ApiError, assertVersion(), proofFormat(), ProofUploadInterceptor

## Knowledge Gaps
- **410 isolated node(s):** `MeProfile`, `AuthSession`, `AlertItem`, `DriverTripDetail`, `CustomerShipmentItem` (+405 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1629 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **87 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `ColdTrack Backend` connect `ColdTrack Backend` to `mqtt-credentials.integration.test.ts`, `ColdTrack`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **What connects `MeProfile`, `AuthSession`, `AlertItem` to the rest of the system?**
  _410 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `mobileApi.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07039337474120083 - nodes in this community are weakly interconnected._
- **Why does `assertVersion()` connect `ApiError` to `ColdTrack Backend`, `asService`, `.create`, `ShipmentsService`, `AlertsService`, `@nestjs/common`, `api-guard.integration.test.ts`, `DB`, `.create`, `GuardFixtureController`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._
- **Should `TripVersionDto` be split into smaller, more focused modules?**
  _Cohesion score 0.13825757575757575 - nodes in this community are weakly interconnected._
- **Why does `scripts` connect `scripts` to `coldtrack-be/package.json`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Should `adminApiService.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10374149659863946 - nodes in this community are weakly interconnected._