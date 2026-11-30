# Graph Report - DoAnTotNghiep  (2026-11-29)

## Corpus Check
- 238 files · ~179,664 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 24 file(s) not represented in the graph (top: (none) 9, .css 7, .conf 3)

## Summary
- 2077 nodes · 5177 edges · 138 communities (100 shown, 38 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 97 edges (avg confidence: 0.9)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `fcce9b8e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- driverTypes.ts
- Shared Admin Components
- BE-0: Đặc tả thiết kế backend ColdTrack
- Status Badges Content
- ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.4
- ColdTrack Backend
- Product Interface Rules
- check-ui-fixes.mjs
- coldtrack-web/package.json
- Driver Implementation Handoff
- ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.3
- data.ts
- Frontend TypeScript Configuration
- CreateShipmentDto
- Customer Implementation Handoff
- Node TypeScript Configuration
- Authentication Implementation Handoff
- Landing Implementation Handoff
- Admin Implementation Handoff
- Screen Role Mapping
- mqtt-local.ts
- alert-engine.ts
- pending
- useAuth
- Project Setup Guide
- .create
- GuardFixtureController
- adminService.ts
- TripsTestModule
- .create
- React Lint Rules
- mqtt-credentials.integration.test.ts
- Demo Environment Flags
- Cold Chain Architecture
- ApiRequest
- 11. Bổ sung thiết kế để triển khai
- BE-0: Đặc tả thiết kế backend ColdTrack
- MutationDto
- service.ts
- NguoiDung
- schema.ts
- ref_node_crypto
- NotificationsQueryDto
- main.cpp
- HealthController
- RequirePermission
- Graphify Navigation Rules
- HTML Document Shell
- devDependencies
- TypeScript Project References
- AdminService
- ShipmentsService
- ProfilesTestModule
- approved
- adminService.ts
- services
- x-app
- mosquitto-test
- environment
- 5. Hợp đồng MQTT
- mosquitto
- 5. Hợp đồng MQTT
- publisher
- ingest
- @playwright/test
- bootstrap.ts
- ColdTrack — Thiết kế backend MVP để duyệt
- ingest.integration.test.ts
- ColdTrack
- ApiError
- vite.config.ts
- DriverContext.tsx
- 2. Tài khoản, hồ sơ và quyền
- 5. Thời gian, ingest và SD
- JwtVerifier
- 3. ERD
- 9. GPS và Realtime
- dependencies
- scripts
- ShipmentsController
- UpdateProfileDto
- ingest.ts
- EngineTestModule
- DriverService
- MOCK_USERS
- AlertsTestModule
- AuthPages.tsx
- App.tsx
- Reading
- landingService.ts
- .invite
- mosquitto
- rollup.integration.test.ts
- customer.test.tsx
- Cold-chain ESP32 firmware (ESP32 + MQTT)
- AlertLevel
- Lightning Favicon Asset
- Reusable Icon Sprite
- Layered Hero Illustration
- React Branding Asset
- Vite Branding Asset
- scripts
- configure-local.mjs
- compilerOptions
- AlertEvt
- coldtrack-be/package.json
- Các bước
- api
- BE-1-BE-3-implementation-plan.md
- @nestjs/common
- tsconfig.build.json
- .prettierrc.json
- tsconfig.test.json
- scripts
- sampleAndQueue
- Config
- netTask
- TripProofDto
- seed-bootstrap.integration.test.ts
- DatabaseLifecycle
- views-storage-realtime.integration.test.ts
- shipments-trips.integration.test.ts
- CreateRelayCommandDto
- CreateTemperatureConfigDto
- alerts-notifications.integration.test.ts
- telemetry.integration.test.ts
- IdempotencyInterceptor
- TestAppModule
- PublisherTestModule
- RelayTestModule
- ShipmentTestModule
- gen-certs.sh script
- test-tls.sh
- GuardFixturesModule
- ConfigTestModule
- SegmentsTestModule

## God Nodes (most connected - your core abstractions)
1. `ApiError` - 49 edges
2. `ApiRequest` - 48 edges
3. `react` - 48 edges
4. `scripts` - 46 edges
5. `App()` - 43 edges
6. `StatePanel()` - 40 edges
7. `RequirePermission()` - 39 edges
8. `@nestjs/common` - 39 edges
9. `numberVi()` - 39 edges
10. `temperatureVi()` - 38 edges

## Surprising Connections (you probably didn't know these)
- `9. Tiêu chí nghiệm thu triển khai sau BE-0` --references--> `pending()`  [INFERRED]
  BE-0-backend-spec-v0.3.md → coldtrack-be/test/shipments-api.integration.test.ts
- `5.1 Topic` --references--> `online()`  [INFERRED]
  BE-0-backend-spec-v0.3.md → coldtrack-be/test/trip-segments.integration.test.ts
- `5.1 Topic` --references--> `online()`  [INFERRED]
  BE-0-backend-spec-v0.4.md → coldtrack-be/test/trip-segments.integration.test.ts
- `3. Topic MQTT` --references--> `online()`  [INFERRED]
  smart-cold-chain-main/readme.md → coldtrack-be/test/trip-segments.integration.test.ts
- `4. Ma trận quyền` --references--> `pending()`  [INFERRED]
  BE-0-backend-spec-review.md → coldtrack-be/test/shipments-api.integration.test.ts

## Import Cycles
- None detected.

## Communities (138 total, 38 thin omitted)

### Community 0 - "driverTypes.ts"
Cohesion: 0.14
Nodes (27): DRIVER_HISTORY_OWNERS, DRIVER_MOCK, DRIVER_RESOURCE_IDS, driverMockConfig(), driverRuntime(), initialDriverSettings(), CanhBao, adminService (+19 more)

### Community 1 - "Shared Admin Components"
Cohesion: 0.11
Nodes (91): BackLink(), Chart(), DataGate(), DataTable(), ErrorNotice(), Filters(), KeyValues(), PageHeading() (+83 more)

### Community 2 - "BE-0: Đặc tả thiết kế backend ColdTrack"
Cohesion: 0.11
Nodes (18): 0. Giả định và giá trị khởi đầu, 10. Chờ xác nhận, 12. Quyết định chờ chủ đồ án, 13. Đối chiếu rà soát, 14. Nghiệm thu bổ sung v0.4, 1. Kiến trúc và ranh giới truy cập, 2. ERD, 5.1 Topic (+10 more)

### Community 3 - "Status Badges Content"
Cohesion: 0.11
Nodes (38): Badge(), BadgeProps, BadgeVariant, getVariantFromStatus(), variantStyles, landingContent, ArchitectureNode(), ComparisonItem() (+30 more)

### Community 4 - "ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.4"
Cohesion: 0.06
Nodes (31): 1. Phạm vi và thông số, 2. Kiến trúc và phân quyền, 3. Schema tối thiểu, 4.1 Dải nhiệt, 4.2 Relay tay, 4.3 Telemetry và giờ, 4. MQTT và firmware, 5. API BE-2 và tổng tắt tay (+23 more)

### Community 5 - "ColdTrack Backend"
Cohesion: 0.08
Nodes (25): Bước 0.1 — API, Bước 0.2 — Docker Compose TLS, Bước 1.1 — Baseline tài khoản, Bước 1.2 — Xe, thiết bị và phân công, Bước 1.3 — Lô, chuyến, giao nhận và phiên thiết bị, Bước 1.8 — Seed demo và kiểu Kysely, Bước 1.9 — MQTT TLS, Bước 2.1 — Guard API (+17 more)

### Community 6 - "Product Interface Rules"
Cohesion: 0.07
Nodes (8): Badge, ColdTrack Web: Quy tắc nghiệp vụ và từ vựng, Drawer, Header, Modal, Sidebar, StatCard, Table

### Community 8 - "coldtrack-web/package.json"
Cohesion: 0.13
Nodes (20): devDependencies, jsdom@^29.1.1, oxlint@^1.89.0, @testing-library/user-event@^14.6.8, @types/node@^24.19.2, @types/react@^19.3.0, @types/react-dom@^19.3.0, typescript@~7.0.2 (+12 more)

### Community 9 - "Driver Implementation Handoff"
Cohesion: 0.09
Nodes (8): B4 — Tài xế ColdTrack Web, datChuan, DRIVER_HISTORY_OWNERS, DRIVER_RESOURCE_IDS, DriverProvider, DriverRepository, DriverService, trangThaiNhietDo

### Community 10 - "ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.3"
Cohesion: 0.15
Nodes (13): BE-1 — Nền dữ liệu, quyền và môi trường, BE-2 — API nghiệp vụ, transaction và lệnh, BE-3 — Ingest, firmware contract, cảnh báo và demo đầu-cuối, C2. Đồng bộ trạng thái máy nén, C3. Ingest chạy ở đâu, chi phí và rủi ro?, C4. Realtime: bảng, kênh và kết nối, C5. Công cụ truy vấn và chống lệch schema, C6. Simulator chạy và kiểm thử thế nào? (+5 more)

### Community 11 - "data.ts"
Cohesion: 0.13
Nodes (21): ADMIN_MOCK_OPTIONS, createAdminMockData(), MOCK_CANH_BAO, MOCK_LICH_SU, MOCK_LO_HANG, MOCK_NHAT_KY, MOCK_XE, SAN_PHAM_DONG_LANH (+13 more)

### Community 12 - "Frontend TypeScript Configuration"
Cohesion: 0.10
Nodes (19): compilerOptions, allowArbitraryExtensions, allowImportingTsExtensions, erasableSyntaxOnly, jsx, lib, module, moduleDetection (+11 more)

### Community 13 - "CreateShipmentDto"
Cohesion: 0.22
Nodes (5): AssignShipmentDto, CreateShipmentDto, RejectShipmentDto, ShipmentVersionDto, UpdateShipmentDto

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
Cohesion: 0.11
Nodes (29): derive, hashMosquittoCredential(), matchesMosquittoHash(), MOSQUITTO_HASH_ITERATIONS, assertSim(), atomicWrite(), config, createSecret() (+21 more)

### Community 21 - "alert-engine.ts"
Cohesion: 0.05
Nodes (28): Alert, AlertEngine, Config, Log, micros(), Reading, Rule, rules (+20 more)

### Community 22 - "pending"
Cohesion: 0.10
Nodes (26): 0. Giả định và giá trị khởi đầu, 10. Chờ xác nhận, 12. Phiếu rà soát của chủ đồ án, 1. Kiến trúc và ranh giới truy cập, 2. ERD, 3. Bảng và ràng buộc chính, 4. Ma trận quyền, 6. State machines (+18 more)

### Community 23 - "useAuth"
Cohesion: 0.21
Nodes (13): AuthContext, AuthContextType, useAuth(), ForbiddenPage(), GuestRoute(), allowedPaths, postLoginDestination(), ProtectedRoute() (+5 more)

### Community 24 - "Project Setup Guide"
Cohesion: 0.25
Nodes (6): Oxlint, React, React + TypeScript + Vite, SWC, TypeScript, Vite

### Community 27 - "adminService.ts"
Cohesion: 0.14
Nodes (10): CUSTOMER_HISTORY_OWNERS, LoHang, TemperatureConfig, CustomerConfig, CustomerError, CustomerService, CustomerSettings, CustomerShipment (+2 more)

### Community 30 - "React Lint Rules"
Cohesion: 0.33
Nodes (5): plugins, rules, react/only-export-components, react/rules-of-hooks, $schema

### Community 31 - "mqtt-credentials.integration.test.ts"
Cohesion: 0.15
Nodes (14): as(), ca, clients, db, delivered(), deniedWrite(), login(), marker() (+6 more)

### Community 32 - "Demo Environment Flags"
Cohesion: 0.33
Nodes (6): VITE_DEMO, VITE_DEMO, VITE_DEMO, VITE_DEMO, VITE_DEMO, VITE_DEMO

### Community 33 - "Cold Chain Architecture"
Cohesion: 0.33
Nodes (6): Audit log, coi lại giao thức MQTT : mosquitto mqtt, ETA, GPS, MQTT, Proof of Delivery

### Community 35 - "11. Bổ sung thiết kế để triển khai"
Cohesion: 0.20
Nodes (10): 11.4 Tính liên tục và vòng đời cảnh báo, 11.5.1 Thoát manual_off và ưu tiên firmware (F1/F12), 11.5.2 Tổng ngân sách off mỗi chuyến (F2), 11.5.3 Phục hồi control_seq khi hỏng flash/thay thiết bị (F10), 11.5 Lệnh, outbox và cấu hình hiệu lực, 11.6 Hoàn thành chuyến, độ phủ và bằng chứng giao nhận, 11.7 Đọc dữ liệu, RLS và bí mật, 11.8 Tổng hợp, dung lượng và tác vụ nền (+2 more)

### Community 36 - "BE-0: Đặc tả thiết kế backend ColdTrack"
Cohesion: 0.17
Nodes (12): 0. Giả định và giá trị khởi đầu, 10. Chờ xác nhận, 12. Quyết định chờ chủ đồ án, 13. Đối chiếu rà soát, 14. Nghiệm thu bổ sung v0.3, 1. Kiến trúc và ranh giới truy cập, 2. ERD, 6. State machines (+4 more)

### Community 38 - "service.ts"
Cohesion: 0.18
Nodes (13): AuthError, createMockAuthService(), RegisterInput, ResetRequest, setup(), AuthFormKind, AuthFormValues, PASSWORD_HELP (+5 more)

### Community 39 - "NguoiDung"
Cohesion: 0.22
Nodes (3): NguoiDung, CustomerRepository, DriverRepository

### Community 40 - "schema.ts"
Cohesion: 0.05
Nodes (42): AccountAccess, AccountInvitations, AlertEngineState, AlertEvents, Alerts, AuditLogs, CustomerShipmentsView, CustomerTripsView (+34 more)

### Community 41 - "ref_node_crypto"
Cohesion: 0.04
Nodes (73): TemperatureConfigsModule, TripsModule, ApiModule, configureApi(), ApiExceptionFilter, requestId(), device, env (+65 more)

### Community 42 - "NotificationsQueryDto"
Cohesion: 0.18
Nodes (5): AlertsQueryDto, AlertVersionDto, NotificationsQueryDto, ReadNotificationDto, ResolveAlertDto

### Community 43 - "main.cpp"
Cohesion: 0.11
Nodes (7): ensureMqtt(), loadConfig(), onMessage(), publishAck(), publishConfig(), saveConfig(), setup()

### Community 45 - "RequirePermission"
Cohesion: 0.25
Nodes (3): AlertsController, NotificationsController, ApiRequest

### Community 46 - "Graphify Navigation Rules"
Cohesion: 0.67
Nodes (3): graphify, graphify query, graphify update

### Community 47 - "HTML Document Shell"
Cohesion: 0.67
Nodes (3): <!doctype html>, ColdTrack, Inter

### Community 48 - "devDependencies"
Cohesion: 0.06
Nodes (31): devDependencies, eslint@^10.15.0, @eslint/js@^10.0.1, jest@^30.5.2, kysely-codegen@0.20.0, prettier@3.10.1, supabase@3.1.0, tsx@4.23.15 (+23 more)

### Community 53 - "approved"
Cohesion: 0.10
Nodes (21): 11.1 Quy ước dữ liệu và giao dịch, 11.2 Hợp đồng HTTP API tối thiểu, 11.4 Tính liên tục và vòng đời cảnh báo, 11.5 Lệnh, outbox và cấu hình hiệu lực, 11.6 Hoàn thành chuyến và bằng chứng giao nhận, 11.7 Đọc dữ liệu, RLS và bí mật, 11.8 Tổng hợp, dung lượng và tác vụ nền, 11.9 Nghiệm thu bổ sung (+13 more)

### Community 54 - "adminService.ts"
Cohesion: 0.21
Nodes (14): customerMockConfig(), initialCustomerSettings(), createMockAdminService(), setup(), AdminError, vehicleIssue(), input(), setup() (+6 more)

### Community 55 - "services"
Cohesion: 0.22
Nodes (8): image, ports, restart, name, services, mailpit, volumes, mqtt-data

### Community 56 - "x-app"
Cohesion: 0.20
Nodes (10): depends_on, mosquitto, depends_on, condition, depends_on, x-app, depends_on, init (+2 more)

### Community 57 - "mosquitto-test"
Cohesion: 0.20
Nodes (10): command, image, networks, ports, profiles, volumes, networks, tls-test (+2 more)

### Community 58 - "environment"
Cohesion: 0.42
Nodes (9): environment, DATABASE_URL, MQTT_CA_FILE, MQTT_URL, NODE_ENV, PORT, environment, environment (+1 more)

### Community 59 - "5. Hợp đồng MQTT"
Cohesion: 0.15
Nodes (13): 11.3 Thời gian, gửi bù và phân chuyến, 5.1 Topic, 5.2 Payload telemetry, 5.3 Sync ACK, 5.4 Lệnh điều khiển, 5.5 Time-sync, 5.6 Quyền ACL (Mosquitto), 5. Hợp đồng MQTT (+5 more)

### Community 60 - "mosquitto"
Cohesion: 0.40
Nodes (5): image, ports, restart, volumes, mosquitto

### Community 61 - "5. Hợp đồng MQTT"
Cohesion: 0.29
Nodes (7): 5.1 Topic, 5.2 Payload telemetry, 5.3 Sync ACK, 5.4 Lệnh điều khiển, 5.5 Time-sync, 5.6 Quyền ACL (Mosquitto), 5. Hợp đồng MQTT

### Community 62 - "publisher"
Cohesion: 0.24
Nodes (10): build, context, target, build, build, env_file, init, restart (+2 more)

### Community 63 - "ingest"
Cohesion: 0.40
Nodes (5): env_file, init, restart, volumes, ingest

### Community 64 - "@playwright/test"
Cohesion: 0.14
Nodes (6): @playwright/test@^1.64.1, problems, problems, problems, problems, @playwright/test

### Community 65 - "bootstrap.ts"
Cohesion: 0.13
Nodes (16): ApiErrorFilter, bootstrap(), Environment, loadEnvironment(), optionalValue, port, positiveInt, schema (+8 more)

### Community 66 - "ColdTrack — Thiết kế backend MVP để duyệt"
Cohesion: 0.17
Nodes (12): 10.1. Simulator demo, 10.2. Chính sách dung lượng tạm thời, 10. Simulator, giữ dữ liệu và giới hạn Free, 11. Vận hành, Storage và kiểm thử, 12. Thứ tự triển khai và điểm duyệt, 13. Nguồn kỹ thuật, 1. Phạm vi và công nghệ, 4. Vòng đời và ghi nghiệp vụ (+4 more)

### Community 67 - "ingest.integration.test.ts"
Cohesion: 0.17
Nodes (11): asClient(), env, isolated(), rejects(), ack(), command(), exec, Packet (+3 more)

### Community 68 - "ColdTrack"
Cohesion: 0.33
Nodes (4): Backend, Chạy frontend web, ColdTrack, Cấu trúc dự án

### Community 69 - "ApiError"
Cohesion: 0.07
Nodes (10): AlertsService, RelayCommandsService, TemperatureConfigsService, TripsService, asService(), ApiError, assertVersion(), canonicalJson() (+2 more)

### Community 70 - "vite.config.ts"
Cohesion: 0.22
Nodes (7): @tailwindcss/vite@^4.3.3, vite@^8.3.5, @vitejs/plugin-react@^6.1.2, checkoutKey, @tailwindcss/vite, vite, @vitejs/plugin-react

### Community 71 - "DriverContext.tsx"
Cohesion: 0.29
Nodes (12): Header(), Sidebar(), AppLayout(), AdminContext, AdminContextValue, useOptionalAdmin(), DemoState, useOptionalCustomer() (+4 more)

### Community 72 - "2. Tài khoản, hồ sơ và quyền"
Cohesion: 0.50
Nodes (4): 2.1. Nguồn quyền, 2.2. Ma trận quyền, 2.3. Ranh giới dữ liệu, 2. Tài khoản, hồ sơ và quyền

### Community 73 - "5. Thời gian, ingest và SD"
Cohesion: 0.50
Nodes (4): 5.1. Định dạng bản tin, 5.2. Pipeline, 5.3. Mất kết nối và SD đầy, 5. Thời gian, ingest và SD

### Community 75 - "3. ERD"
Cohesion: 0.67
Nodes (3): 3.1. Tài khoản và phân quyền, 3.2. Vận chuyển, dữ liệu và điều khiển, 3. ERD

### Community 76 - "9. GPS và Realtime"
Cohesion: 0.67
Nodes (3): 9.1. Chính sách GPS đề xuất để duyệt, 9.2. Cơ chế realtime, 9. GPS và Realtime

### Community 77 - "dependencies"
Cohesion: 0.25
Nodes (8): dependencies, lucide-react@^1.65.0, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.5, tailwindcss@^4.3.3, react-dom, tailwindcss

### Community 78 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, preview, test

### Community 79 - "ShipmentsController"
Cohesion: 0.33
Nodes (3): ShipmentsController, RequirePermission(), IDEMPOTENT

### Community 80 - "UpdateProfileDto"
Cohesion: 0.08
Nodes (9): AcceptInvitationDto, InviteDto, UpdateProfileDto, AccountsService, invitationHash(), isUniqueConflict(), EmailSender, MailpitEmailSender (+1 more)

### Community 81 - "ingest.ts"
Cohesion: 0.09
Nodes (26): canonical(), Drop, hash(), Ingest, Log, client, env, ingest (+18 more)

### Community 84 - "MOCK_USERS"
Cohesion: 0.12
Nodes (9): @testing-library/react@^16.3.3, open(), open(), AuthService, authService, AUTH_MOCK, MOCK_THONG_KE, MOCK_USERS (+1 more)

### Community 86 - "AuthPages.tsx"
Cohesion: 0.24
Nodes (11): AuthHeading(), AuthLayout(), AuthLogo(), BackToLogin(), AuthFormPage(), ResetExpiredPage(), ResetSuccessPage(), ForgotPasswordPage() (+3 more)

### Community 87 - "App.tsx"
Cohesion: 0.29
Nodes (12): App(), HomeRedirect(), OverviewAlias(), AuthProvider(), NotFoundPage(), Identity(), setup(), DriverAlertsPage() (+4 more)

### Community 88 - "Reading"
Cohesion: 0.18
Nodes (13): bufferToSD(), buildJson(), publishReading(), Reading, alert, door, gpsFix, hum (+5 more)

### Community 89 - "landingService.ts"
Cohesion: 0.29
Nodes (11): LANDING_MOCK_OPTIONS, LANDING_TESTIMONIALS, landingMockPresets(), landingMockRecords(), PublicMilestone, PublicTracking, Testimonial, ProductPreset (+3 more)

### Community 91 - "mosquitto"
Cohesion: 0.20
Nodes (9): container_name, image, ports, restart, volumes, services, mosquitto, volumes (+1 more)

### Community 92 - "rollup.integration.test.ts"
Cohesion: 0.19
Nodes (7): Fixture, Options, scan(), start(), stop(), until(), Worker

### Community 93 - "customer.test.tsx"
Cohesion: 0.29
Nodes (11): CreateShipmentPage(), change(), fillValid(), Identity(), setup(), CustomerHistoryPage(), CustomerSettingsPage(), CustomerShipmentsPage() (+3 more)

### Community 94 - "Cold-chain ESP32 firmware (ESP32 + MQTT)"
Cohesion: 0.29
Nodes (6): 1. Chạy Mosquitto, 2. Đấu nối (ESP32 DevKit V1), 3. Topic MQTT, 4. Test, 5. Lưu ý, Cold-chain ESP32 firmware (ESP32 + MQTT)

### Community 95 - "AlertLevel"
Cohesion: 0.29
Nodes (7): AlertLevel, AL_CRITICAL, AL_DOOR, AL_HIGH, AL_LOW, AL_OK, AL_SENSOR

### Community 101 - "scripts"
Cohesion: 0.04
Nodes (46): scripts, build, check:local, db:migration, db:reset, db:seed, db:start, db:start:full (+38 more)

### Community 102 - "configure-local.mjs"
Cohesion: 0.18
Nodes (8): brokerConfig, databaseAddress, db, deviceFile, envFile, passwordPath, root, status

### Community 103 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, emitDecoratorMetadata, esModuleInterop, experimentalDecorators, forceConsistentCasingInFileNames, module, moduleResolution, outDir (+8 more)

### Community 104 - "AlertEvt"
Cohesion: 0.33
Nodes (6): AlertEvt, level, temp, ts, publishAlert(), r2()

### Community 105 - "coldtrack-be/package.json"
Cohesion: 0.07
Nodes (30): ALGORITHMS, dependencies, class-transformer@0.5.1, class-validator@0.15.1, dotenv@18.0.10, jose@6.2.17, kysely@0.29.8, mqtt@5.16.1 (+22 more)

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
Nodes (35): AccountsModule, AlertsModule, Principal, AppModule, createApi(), DevicesModule, HealthModule, RelayCommandsModule (+27 more)

### Community 110 - "tsconfig.build.json"
Cohesion: 0.50
Nodes (3): exclude, extends, ./tsconfig.json

### Community 112 - "tsconfig.test.json"
Cohesion: 0.25
Nodes (7): compilerOptions, outDir, sourceMap, exclude, extends, include, ./tsconfig.json

### Community 113 - "scripts"
Cohesion: 0.25
Nodes (7): name, private, scripts, build, lint, start, test

### Community 114 - "sampleAndQueue"
Cohesion: 0.33
Nodes (6): controlTEC(), evalAlert(), nowEpoch(), lat, sampleAndQueue(), syncTimeFromGPS()

### Community 115 - "Config"
Cohesion: 0.40
Nodes (5): Config, setpoint, tempCritical, tempMax, tempMin

### Community 116 - "netTask"
Cohesion: 0.50
Nodes (5): doAlertCall(), ensureNetwork(), flushSD(), loop(), netTask()

### Community 117 - "TripProofDto"
Cohesion: 0.31
Nodes (3): TripNotesDto, TripProofDto, TripVersionDto

### Community 118 - "seed-bootstrap.integration.test.ts"
Cohesion: 0.22
Nodes (5): authClient(), credentialPath, demoCodes, env, signIn()

### Community 120 - "views-storage-realtime.integration.test.ts"
Cohesion: 0.29
Nodes (6): asClient(), driverFields, env, isolated(), summaryFields, viewNames

### Community 121 - "shipments-trips.integration.test.ts"
Cohesion: 0.47
Nodes (4): asClient(), env, isolated(), rejected()

### Community 125 - "alerts-notifications.integration.test.ts"
Cohesion: 0.60
Nodes (4): asClient(), env, isolated(), rejects()

### Community 126 - "telemetry.integration.test.ts"
Cohesion: 0.60
Nodes (4): asClient(), env, isolated(), rejectsCheck()

## Knowledge Gaps
- **82 isolated node(s):** `./tsconfig.json`, `./tsconfig.json`, `AL_OK`, `AL_LOW`, `AL_HIGH` (+77 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 918 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **38 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `Shared Admin Components` to `Status Badges Content`, `DriverContext.tsx`, `coldtrack-web/package.json`, `dependencies`, `App.tsx`, `useAuth`, `AuthPages.tsx`, `customer.test.tsx`?**
  _High betweenness centrality (0.109) - this node is a cross-community bridge._
- **What connects `./tsconfig.json`, `./tsconfig.json`, `AL_OK` to the rest of the system?**
  _82 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `driverTypes.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.13781512605042018 - nodes in this community are weakly interconnected._
- **Why does `@playwright/test` connect `@playwright/test` to `coldtrack-web/package.json`, `check-ui-fixes.mjs`?**
  _High betweenness centrality (0.083) - this node is a cross-community bridge._
- **Should `Shared Admin Components` be split into smaller, more focused modules?**
  _Cohesion score 0.1054287962234461 - nodes in this community are weakly interconnected._
- **Why does `pending()` connect `pending` to `ref_node_crypto`, `Các bước`, `BE-0: Đặc tả thiết kế backend ColdTrack`, `approved`?**
  _High betweenness centrality (0.060) - this node is a cross-community bridge._
- **Should `BE-0: Đặc tả thiết kế backend ColdTrack` be split into smaller, more focused modules?**
  _Cohesion score 0.1111111111111111 - nodes in this community are weakly interconnected._