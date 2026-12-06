# Graph Report - DoAnTotNghiep  (2026-12-05)

## Corpus Check
- 291 files · ~203,000 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 27 file(s) not represented in the graph (top: (none) 9, .css 7, .example 4)

## Summary
- 2356 nodes · 5810 edges · 145 communities (114 shown, 31 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 181 edges (avg confidence: 0.9)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `ae590d3e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- App.tsx
- ShipmentPages.tsx
- BE-0: Đặc tả thiết kế backend ColdTrack
- Status Badges Content
- ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.4
- ColdTrack Backend
- Product Interface Rules
- AuthPages.tsx
- coldtrack-web/package.json
- Driver Implementation Handoff
- ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.3
- data.ts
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
- relay-commands.integration.test.ts
- Project Setup Guide
- .create
- GuardFixtureController
- alert-engine.ts
- trips-api.integration.test.ts
- .create
- React Lint Rules
- TripVersionDto
- Demo Environment Flags
- Cold Chain Architecture
- NguoiDung
- online
- BE-0: Đặc tả thiết kế backend ColdTrack
- MutationDto
- TripEvaluation
- DriverService
- schema.ts
- ref_node_fs
- Publisher
- main.cpp
- HealthController
- adminTypes.ts
- Graphify Navigation Rules
- HTML Document Shell
- devDependencies
- TypeScript Project References
- mqtt-credentials.integration.test.ts
- shipments.service.ts
- api.module.ts
- 11. Bổ sung thiết kế để triển khai
- adminService.ts
- services
- x-app
- mosquitto-test
- environment
- AdminService
- mosquitto
- 5. Hợp đồng MQTT
- ingest
- Kiểm thử siêu âm và relay offline — 2026-12-05
- @playwright/test
- bootstrap.ts
- ColdTrack — Thiết kế backend MVP để duyệt
- trip-evaluation.integration.test.ts
- ColdTrack
- ApiError
- mqtt-client.ts
- UpdateProfileDto
- 2. Tài khoản, hồ sơ và quyền
- 5. Thời gian, ingest và SD
- trip-segments.integration.test.ts
- 3. ERD
- 9. GPS và Realtime
- Luồng hoạt động hiện tại của firmware
- @supabase/supabase-js
- ApiRequest
- profiles-invitations.integration.test.ts
- ingest.ts
- dotenv
- react
- CustomerService
- dependencies
- mqtt_test.cpp
- approved
- AdminUI.tsx
- scripts
- Reading
- mosquitto
- rollup.integration.test.ts
- AuthGuard
- Cold-chain ESP32 firmware (ESP32 + MQTT)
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
- ref_node_crypto
- Các bước
- api
- BE-1-BE-3-implementation-plan.md
- @nestjs/common
- tsconfig.build.json
- .prettierrc.json
- tsconfig.test.json
- scripts
- alert-engine.integration.test.ts
- Config
- Các hàm trong main.cpp
- 5. Hợp đồng MQTT
- simulator
- DatabaseLifecycle
- Bước 3.5 — Rollup phút
- volumes
- check-ui-fixes.mjs
- publisher
- ref_jest_globals
- 11. Bổ sung thiết kế để triển khai
- simulator-04
- mqtt_test_protocol.h
- onMessage
- 2026-12-05-wifi-test.md
- 2026-12-05-real-device-provisioning.md
- gen-certs.sh script
- test-tls.sh
- DriverCurrentPage.tsx
- NotificationsQueryDto
- alerts-api.integration.test.ts
- shipments-api.integration.test.ts
- AuthService
- IdempotencyInterceptor
- 2026-12-05-mqtt-test.md

## God Nodes (most connected - your core abstractions)
1. `scripts` - 52 edges
2. `ApiError` - 50 edges
3. `ApiRequest` - 49 edges
4. `react` - 48 edges
5. `App()` - 43 edges
6. `pg` - 43 edges
7. `@nestjs/common` - 42 edges
8. `StatePanel()` - 40 edges
9. `RequirePermission()` - 40 edges
10. `numberVi()` - 39 edges

## Surprising Connections (you probably didn't know these)
- `5.1 Topic` --references--> `online()`  [INFERRED]
  BE-0-backend-spec-v0.3.md → coldtrack-be/test/trip-segments.integration.test.ts
- `5.1 Topic` --references--> `online()`  [INFERRED]
  BE-0-backend-spec-v0.4.md → coldtrack-be/test/trip-segments.integration.test.ts
- `11.1 Quy ước dữ liệu và giao dịch` --references--> `approved()`  [INFERRED]
  BE-0-backend-spec-review.md → coldtrack-be/test/shipments-api.integration.test.ts
- `11.1 Quy ước dữ liệu và giao dịch` --references--> `approved()`  [INFERRED]
  BE-0-backend-spec-v0.3.md → coldtrack-be/test/shipments-api.integration.test.ts
- `11.3 Thời gian, gửi bù và phân chuyến` --references--> `online()`  [INFERRED]
  BE-0-backend-spec-review.md → coldtrack-be/test/trip-segments.integration.test.ts

## Import Cycles
- None detected.

## Communities (145 total, 31 thin omitted)

### Community 0 - "App.tsx"
Cohesion: 0.10
Nodes (42): App(), HomeRedirect(), OverviewAlias(), AuthContext, AuthContextType, AuthProvider(), useAuth(), ForbiddenPage() (+34 more)

### Community 1 - "ShipmentPages.tsx"
Cohesion: 0.22
Nodes (47): BackLink(), Chart(), DataGate(), DataTable(), Filters(), KeyValues(), PageHeading(), SearchBox() (+39 more)

### Community 2 - "BE-0: Đặc tả thiết kế backend ColdTrack"
Cohesion: 0.15
Nodes (13): 0. Giả định và giá trị khởi đầu, 10. Chờ xác nhận, 12. Quyết định chờ chủ đồ án, 13. Đối chiếu rà soát, 14. Nghiệm thu bổ sung v0.4, 1. Kiến trúc và ranh giới truy cập, 2. ERD, 4. Ma trận quyền (+5 more)

### Community 3 - "Status Badges Content"
Cohesion: 0.09
Nodes (49): Badge(), BadgeProps, BadgeVariant, getVariantFromStatus(), variantStyles, landingContent, LANDING_MOCK_OPTIONS, LANDING_TESTIMONIALS (+41 more)

### Community 4 - "ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.4"
Cohesion: 0.06
Nodes (32): 1. Phạm vi và thông số, 2. Kiến trúc và phân quyền, 3. Schema tối thiểu, 4.1 Dải nhiệt, 4.2 Relay tay, 4.3 Telemetry và giờ, 4. MQTT và firmware, 5. API BE-2 và tổng tắt tay (+24 more)

### Community 5 - "ColdTrack Backend"
Cohesion: 0.08
Nodes (25): Bước 0.1 — API, Bước 0.2 — Docker Compose TLS, Bước 1.1 — Baseline tài khoản, Bước 1.2 — Xe, thiết bị và phân công, Bước 1.3 — Lô, chuyến, giao nhận và phiên thiết bị, Bước 1.8 — Seed demo và kiểu Kysely, Bước 1.9 — MQTT TLS, Bước 2.1 — Guard API (+17 more)

### Community 6 - "Product Interface Rules"
Cohesion: 0.07
Nodes (8): Badge, ColdTrack Web: Quy tắc nghiệp vụ và từ vựng, Drawer, Header, Modal, Sidebar, StatCard, Table

### Community 7 - "AuthPages.tsx"
Cohesion: 0.11
Nodes (24): open(), GuestRoute(), allowedPaths, postLoginDestination(), AuthError, authService, createMockAuthService(), RegisterInput (+16 more)

### Community 8 - "coldtrack-web/package.json"
Cohesion: 0.10
Nodes (25): devDependencies, jsdom@^29.1.1, oxlint@^1.89.0, @testing-library/react@^16.3.3, @testing-library/user-event@^14.6.8, @types/node@^24.19.2, @types/react@^19.3.0, @types/react-dom@^19.3.0 (+17 more)

### Community 9 - "Driver Implementation Handoff"
Cohesion: 0.09
Nodes (8): B4 — Tài xế ColdTrack Web, datChuan, DRIVER_HISTORY_OWNERS, DRIVER_RESOURCE_IDS, DriverProvider, DriverRepository, DriverService, trangThaiNhietDo

### Community 10 - "ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.3"
Cohesion: 0.14
Nodes (14): BE-1 — Nền dữ liệu, quyền và môi trường, BE-2 — API nghiệp vụ, transaction và lệnh, BE-3 — Ingest, firmware contract, cảnh báo và demo đầu-cuối, C1. Mosquitto xác thực thế nào?, C2. Đồng bộ trạng thái máy nén, C3. Ingest chạy ở đâu, chi phí và rủi ro?, C4. Realtime: bảng, kênh và kết nối, C5. Công cụ truy vấn và chống lệch schema (+6 more)

### Community 11 - "data.ts"
Cohesion: 0.13
Nodes (16): open(), ADMIN_MOCK_OPTIONS, MOCK_CANH_BAO, MOCK_LICH_SU, MOCK_LO_HANG, MOCK_NHAT_KY, MOCK_THONG_KE, MOCK_USERS (+8 more)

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
Cohesion: 0.17
Nodes (25): derive, hashMosquittoCredential(), matchesMosquittoHash(), MOSQUITTO_HASH_ITERATIONS, parseRealProvisionArgs(), provisionDeviceCredential(), assertDeviceCode(), assertDeviceIdentity() (+17 more)

### Community 21 - "worker/src/main.ts"
Cohesion: 0.18
Nodes (7): engine, env, evaluation, pool, publisher, rollup, Rollup

### Community 22 - "pending"
Cohesion: 0.18
Nodes (10): 0. Giả định và giá trị khởi đầu, 10. Chờ xác nhận, 12. Phiếu rà soát của chủ đồ án, 1. Kiến trúc và ranh giới truy cập, 2. ERD, 4. Ma trận quyền, 6. State machines, 7. Quy tắc nghiệp vụ (+2 more)

### Community 23 - "relay-commands.integration.test.ts"
Cohesion: 0.15
Nodes (10): RelayCommandsModule, account(), Command, Fixture, fixture(), ORIGINAL_DRIVER_PERMISSIONS, RelayTestModule, request() (+2 more)

### Community 24 - "Project Setup Guide"
Cohesion: 0.25
Nodes (6): Oxlint, React, React + TypeScript + Vite, SWC, TypeScript, Vite

### Community 25 - ".create"
Cohesion: 0.11
Nodes (3): CreateRelayCommandDto, RelayCommandsController, RelayCommandsService

### Community 27 - "alert-engine.ts"
Cohesion: 0.20
Nodes (9): Alert, Config, Log, Reading, Rule, rules, Stamp, State (+1 more)

### Community 28 - "trips-api.integration.test.ts"
Cohesion: 0.16
Nodes (14): account(), depart(), Fixture, fixture(), get(), JPEG, PNG, Proof (+6 more)

### Community 30 - "React Lint Rules"
Cohesion: 0.33
Nodes (5): plugins, rules, react/only-export-components, react/rules-of-hooks, $schema

### Community 31 - "TripVersionDto"
Cohesion: 0.14
Nodes (5): TripNotesDto, TripProofDto, TripVersionDto, TripsController, class-transformer

### Community 32 - "Demo Environment Flags"
Cohesion: 0.33
Nodes (6): VITE_DEMO, VITE_DEMO, VITE_DEMO, VITE_DEMO, VITE_DEMO, VITE_DEMO

### Community 33 - "Cold Chain Architecture"
Cohesion: 0.33
Nodes (6): Audit log, coi lại giao thức MQTT : mosquitto mqtt, ETA, GPS, MQTT, Proof of Delivery

### Community 34 - "NguoiDung"
Cohesion: 0.22
Nodes (3): NguoiDung, CustomerRepository, DriverRepository

### Community 35 - "online"
Cohesion: 0.18
Nodes (11): 11.3 Thời gian, gửi bù và phân chuyến, 5.1 Topic, 5.2 Payload telemetry, 5.3 Sync ACK, 5.4 Lệnh điều khiển, 5.5 Time-sync, 5.6 Quyền ACL (Mosquitto), 5. Hợp đồng MQTT (+3 more)

### Community 36 - "BE-0: Đặc tả thiết kế backend ColdTrack"
Cohesion: 0.15
Nodes (13): 0. Giả định và giá trị khởi đầu, 10. Chờ xác nhận, 12. Quyết định chờ chủ đồ án, 13. Đối chiếu rà soát, 14. Nghiệm thu bổ sung v0.3, 1. Kiến trúc và ranh giới truy cập, 2. ERD, 4. Ma trận quyền (+5 more)

### Community 38 - "TripEvaluation"
Cohesion: 0.17
Nodes (7): shutdown(), TripEvaluation, evaluateLockedTrip(), EvaluationQuery, Metrics, pool, worker

### Community 40 - "schema.ts"
Cohesion: 0.05
Nodes (43): AccountAccess, AccountInvitations, AlertEngineState, AlertEvents, Alerts, AuditLogs, CustomerShipmentsView, CustomerTripsView (+35 more)

### Community 41 - "ref_node_fs"
Cohesion: 0.09
Nodes (16): Command, Event, publisherTransport(), Transport, mqtt@5.16.1, asClient(), env, isolated() (+8 more)

### Community 43 - "main.cpp"
Cohesion: 0.12
Nodes (9): 12. Thời gian và trạng thái, 7. SD: ghi và đồng bộ, Sơ đồ mất mạng, flushSD(), loadConfig(), loop(), nowEpoch(), setup() (+1 more)

### Community 45 - "adminTypes.ts"
Cohesion: 0.11
Nodes (38): DRIVER_HISTORY_OWNERS, DRIVER_MOCK, DRIVER_RESOURCE_IDS, driverMockConfig(), driverRuntime(), initialDriverSettings(), CanhBao, ChuyenLichSu (+30 more)

### Community 46 - "Graphify Navigation Rules"
Cohesion: 0.67
Nodes (3): graphify, graphify query, graphify update

### Community 47 - "HTML Document Shell"
Cohesion: 0.67
Nodes (3): <!doctype html>, ColdTrack, Inter

### Community 48 - "devDependencies"
Cohesion: 0.05
Nodes (58): dependencies, class-transformer@0.5.1, class-validator@0.15.1, dotenv@18.0.10, helmet@8.3.0, kysely@0.29.8, multer@^2.5.0, @nestjs/common@12.4.2 (+50 more)

### Community 50 - "mqtt-credentials.integration.test.ts"
Cohesion: 0.12
Nodes (18): as(), ca, clients, db, delivered(), deniedWrite(), login(), marker() (+10 more)

### Community 51 - "shipments.service.ts"
Cohesion: 0.14
Nodes (7): AssignShipmentDto, CreateShipmentDto, RejectShipmentDto, ShipmentVersionDto, UpdateShipmentDto, isUnique(), ShipmentsService

### Community 52 - "api.module.ts"
Cohesion: 0.06
Nodes (25): createApi(), ApiModule, configureApi(), ApiExceptionFilter, errorStatus, requestId(), ALGORITHMS, JwtVerifier (+17 more)

### Community 53 - "11. Bổ sung thiết kế để triển khai"
Cohesion: 0.25
Nodes (8): 11.1 Quy ước dữ liệu và giao dịch, 11.4 Tính liên tục và vòng đời cảnh báo, 11.5 Lệnh, outbox và cấu hình hiệu lực, 11.6 Hoàn thành chuyến, độ phủ và bằng chứng giao nhận, 11.7 Đọc dữ liệu, RLS và bí mật, 11.8 Tổng hợp, dung lượng và tác vụ nền, 11.9 Nghiệm thu bổ sung, 11. Bổ sung thiết kế để triển khai

### Community 54 - "adminService.ts"
Cohesion: 0.14
Nodes (24): createAdminMockData(), CUSTOMER_HISTORY_OWNERS, customerMockConfig(), initialCustomerSettings(), adminService, createMockAdminService(), AdminError, vehicleIssue() (+16 more)

### Community 55 - "services"
Cohesion: 0.13
Nodes (14): image, ports, restart, name, services, mailpit, simulator-02, simulator-03 (+6 more)

### Community 56 - "x-app"
Cohesion: 0.20
Nodes (10): depends_on, mosquitto, depends_on, condition, depends_on, x-app, depends_on, init (+2 more)

### Community 57 - "mosquitto-test"
Cohesion: 0.20
Nodes (10): command, image, networks, ports, profiles, volumes, networks, tls-test (+2 more)

### Community 58 - "environment"
Cohesion: 0.33
Nodes (11): environment, DATABASE_URL, MQTT_CA_FILE, MQTT_URL, NODE_ENV, PORT, SIMULATOR_DATA_DIR, environment (+3 more)

### Community 60 - "mosquitto"
Cohesion: 0.40
Nodes (5): image, ports, restart, volumes, mosquitto

### Community 61 - "5. Hợp đồng MQTT"
Cohesion: 0.29
Nodes (7): 5.1 Topic, 5.2 Payload telemetry, 5.3 Sync ACK, 5.4 Lệnh điều khiển, 5.5 Time-sync, 5.6 Quyền ACL (Mosquitto), 5. Hợp đồng MQTT

### Community 62 - "ingest"
Cohesion: 0.24
Nodes (11): build, context, target, build, env_file, init, restart, volumes (+3 more)

### Community 63 - "Kiểm thử siêu âm và relay offline — 2026-12-05"
Cohesion: 0.11
Nodes (17): Bảng S2 chờ số liệu thật, Các mục còn cần xác nhận, Danh sách marker merge — chưa chọn phía, Ghi nhận trước khi làm, Kiểm thử siêu âm và relay offline — 2026-12-05, Kết quả S1–S7, Phát hiện từ kiểm tra tĩnh, Quy trình S1–S7: cách đo, tiêu chí đạt và điều kiện dừng (+9 more)

### Community 64 - "@playwright/test"
Cohesion: 0.14
Nodes (6): @playwright/test@^1.64.1, problems, problems, problems, problems, @playwright/test

### Community 65 - "bootstrap.ts"
Cohesion: 0.21
Nodes (10): ApiErrorFilter, bootstrap(), Environment, loadEnvironment(), optionalValue, port, positiveInt, schema (+2 more)

### Community 66 - "ColdTrack — Thiết kế backend MVP để duyệt"
Cohesion: 0.17
Nodes (12): 10.1. Simulator demo, 10.2. Chính sách dung lượng tạm thời, 10. Simulator, giữ dữ liệu và giới hạn Free, 11. Vận hành, Storage và kiểm thử, 12. Thứ tự triển khai và điểm duyệt, 13. Nguồn kỹ thuật, 1. Phạm vi và công nghệ, 4. Vòng đời và ghi nghiệp vụ (+4 more)

### Community 67 - "trip-evaluation.integration.test.ts"
Cohesion: 0.13
Nodes (14): evaluate(), EvaluationTestModule, Fixture, fixture(), ORIGINAL_CUSTOMER, ORIGINAL_DRIVER, ready(), request() (+6 more)

### Community 68 - "ColdTrack"
Cohesion: 0.29
Nodes (5): Simulator (3.7), Backend, Chạy frontend web, ColdTrack, Cấu trúc dự án

### Community 69 - "ApiError"
Cohesion: 0.09
Nodes (9): AlertsService, TemperatureConfigsService, TripsService, asService(), ApiError, assertVersion(), canonicalJson(), proofFormat() (+1 more)

### Community 70 - "mqtt-client.ts"
Cohesion: 0.07
Nodes (25): Clock, RealClock, VirtualClock, base, commandSchema, Firmware, Journal, JournalRecord (+17 more)

### Community 71 - "UpdateProfileDto"
Cohesion: 0.10
Nodes (7): AcceptInvitationDto, InviteDto, UpdateProfileDto, AccountsController, AccountsService, invitationHash(), isUniqueConflict()

### Community 72 - "2. Tài khoản, hồ sơ và quyền"
Cohesion: 0.50
Nodes (4): 2.1. Nguồn quyền, 2.2. Ma trận quyền, 2.3. Ranh giới dữ liệu, 2. Tài khoản, hồ sơ và quyền

### Community 73 - "5. Thời gian, ingest và SD"
Cohesion: 0.50
Nodes (4): 5.1. Định dạng bản tin, 5.2. Pipeline, 5.3. Mất kết nối và SD đầy, 5. Thời gian, ingest và SD

### Community 74 - "trip-segments.integration.test.ts"
Cohesion: 0.09
Nodes (18): TemperatureConfigsModule, TripsModule, account(), Config, ConfigTestModule, create(), Fixture, fixture() (+10 more)

### Community 75 - "3. ERD"
Cohesion: 0.67
Nodes (3): 3.1. Tài khoản và phân quyền, 3.2. Vận chuyển, dữ liệu và điều khiển, 3. ERD

### Community 76 - "9. GPS và Realtime"
Cohesion: 0.67
Nodes (3): 9.1. Chính sách GPS đề xuất để duyệt, 9.2. Cơ chế realtime, 9. GPS và Realtime

### Community 77 - "Luồng hoạt động hiện tại của firmware"
Cohesion: 0.17
Nodes (11): 11. Cảm biến, 13. Các điểm cần ghi nhận để lập kế hoạch sửa, 1. Cấu trúc, 4. Chọn Wi-Fi hay SIM7600, 8. Cảnh báo, Cửa, DHT22, DS18B20 (+3 more)

### Community 78 - "@supabase/supabase-js"
Cohesion: 0.11
Nodes (13): @supabase/supabase-js@2.119.0, authClient(), credentialPath, demoCodes, env, signIn(), asClient(), driverFields (+5 more)

### Community 79 - "ApiRequest"
Cohesion: 0.16
Nodes (6): AlertsController, NotificationsController, ShipmentsController, RequirePermission(), ApiRequest, IDEMPOTENT

### Community 80 - "profiles-invitations.integration.test.ts"
Cohesion: 0.15
Nodes (6): EMAIL_SENDER, EmailMessage, EmailModule, EmailSender, MailpitEmailSender, NoopEmailSender

### Community 81 - "ingest.ts"
Cohesion: 0.06
Nodes (37): canonical(), Drop, hash(), Ingest, Log, client, env, ingest (+29 more)

### Community 82 - "dotenv"
Cohesion: 0.14
Nodes (16): asClient(), env, isolated(), rejects(), ack(), command(), exec, Packet (+8 more)

### Community 83 - "react"
Cohesion: 0.15
Nodes (19): FieldProps, Header(), Sidebar(), Column, Table(), TableProps, AppLayout(), AdminContext (+11 more)

### Community 85 - "dependencies"
Cohesion: 0.20
Nodes (10): dependencies, lucide-react@^1.65.0, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.5, tailwindcss@^4.3.3, @tailwindcss/vite@^4.3.3, react-dom (+2 more)

### Community 86 - "mqtt_test.cpp"
Cohesion: 0.11
Nodes (11): connectMqtt(), encode(), halt(), loop(), NamedTlsClient, publishOnce(), reserveSession(), setup() (+3 more)

### Community 87 - "approved"
Cohesion: 0.25
Nodes (11): 11.2 Hợp đồng HTTP API tối thiểu, 3. Bảng và ràng buộc chính, 11.2 Hợp đồng HTTP API tối thiểu, 3. Bảng và ràng buộc chính, 11.1 Quy ước dữ liệu và giao dịch, 11.2 Hợp đồng HTTP API tối thiểu, 3. Bảng và ràng buộc chính, device() (+3 more)

### Community 88 - "AdminUI.tsx"
Cohesion: 0.28
Nodes (21): validateEmail(), ErrorNotice(), Panel(), SaveButton(), ThermalScale(), AuthButton(), AuthField(), AuthMessage() (+13 more)

### Community 89 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, preview, test

### Community 90 - "Reading"
Cohesion: 0.12
Nodes (19): 10. Điều khiển relay / TEC, 2. Khởi động — setup(), FreeRTOS và đồng bộ, Phần cứng, controlTEC(), evalAlert(), readDoorOpen(), Reading (+11 more)

### Community 91 - "mosquitto"
Cohesion: 0.20
Nodes (9): container_name, image, ports, restart, volumes, services, mosquitto, volumes (+1 more)

### Community 92 - "rollup.integration.test.ts"
Cohesion: 0.19
Nodes (7): Fixture, Options, scan(), start(), stop(), until(), Worker

### Community 94 - "Cold-chain ESP32 firmware (ESP32 + MQTT)"
Cohesion: 0.25
Nodes (7): alert(), 1. Chạy Mosquitto, 2. Đấu nối (ESP32 DevKit V1), 3. Topic MQTT, 4. Test, 5. Lưu ý, Cold-chain ESP32 firmware (phần 1: ESP32 + MQTT)

### Community 95 - "AlertLevel"
Cohesion: 0.18
Nodes (11): AlertEvt, level, temp, ts, AlertLevel, AL_CRITICAL, AL_DOOR, AL_HIGH (+3 more)

### Community 101 - "scripts"
Cohesion: 0.04
Nodes (52): scripts, build, check:local, db:migration, db:reset, db:seed, db:start, db:start:full (+44 more)

### Community 102 - "11. Bổ sung thiết kế để triển khai"
Cohesion: 0.25
Nodes (8): 11.1 Quy ước dữ liệu và giao dịch, 11.4 Tính liên tục và vòng đời cảnh báo, 11.5 Lệnh, outbox và cấu hình hiệu lực, 11.6 Hoàn thành chuyến và bằng chứng giao nhận, 11.7 Đọc dữ liệu, RLS và bí mật, 11.8 Tổng hợp, dung lượng và tác vụ nền, 11.9 Nghiệm thu bổ sung, 11. Bổ sung thiết kế để triển khai

### Community 103 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, emitDecoratorMetadata, esModuleInterop, experimentalDecorators, forceConsistentCasingInFileNames, module, moduleResolution, outDir (+8 more)

### Community 104 - "Thử Wi-Fi riêng — 2026-12-05"
Cohesion: 0.29
Nodes (6): Build, File thay đổi, Lệnh để người dùng chạy sau — chưa thực thi nạp, Môi trường thử, Sao lưu và xung đột, Thử Wi-Fi riêng — 2026-12-05

### Community 105 - "ref_node_crypto"
Cohesion: 0.09
Nodes (18): device, env, mqtt, brokerConfig, databaseAddress, db, deviceFile, envFile (+10 more)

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
Cohesion: 0.12
Nodes (27): AccountsModule, Principal, AppModule, DevicesModule, HealthModule, Principal, ShipmentsModule, Principal (+19 more)

### Community 110 - "tsconfig.build.json"
Cohesion: 0.50
Nodes (3): exclude, extends, ./tsconfig.json

### Community 112 - "tsconfig.test.json"
Cohesion: 0.25
Nodes (7): compilerOptions, outDir, sourceMap, exclude, extends, include, ./tsconfig.json

### Community 113 - "scripts"
Cohesion: 0.25
Nodes (7): name, private, scripts, build, lint, start, test

### Community 114 - "alert-engine.integration.test.ts"
Cohesion: 0.16
Nodes (8): EngineTestModule, Fixture, SampleOptions, scan(), start(), stop(), until(), Worker

### Community 115 - "Config"
Cohesion: 0.40
Nodes (5): Config, setpoint, tempCritical, tempMax, tempMin

### Community 116 - "Các hàm trong main.cpp"
Cohesion: 0.29
Nodes (16): 3. loop() và các tác vụ, 5. Kết nối MQTT, 6. Luồng telemetry, Các hàm trong main.cpp, Vòng lặp chính, Đường truy cập SIM7600, bufferToSD(), buildJson() (+8 more)

### Community 117 - "5. Hợp đồng MQTT"
Cohesion: 0.29
Nodes (7): 5.1 Topic, 5.2 Payload telemetry, 5.3 Sync ACK, 5.4 Lệnh điều khiển, 5.5 Time-sync, 5.6 Quyền ACL (Mosquitto), 5. Hợp đồng MQTT

### Community 118 - "simulator"
Cohesion: 0.33
Nodes (6): simulator, depends_on, env_file, init, restart, volumes

### Community 121 - "volumes"
Cohesion: 0.33
Nodes (6): volumes, mqtt-data, simulator-01, simulator-02, simulator-03, simulator-04

### Community 124 - "publisher"
Cohesion: 0.40
Nodes (5): env_file, init, restart, volumes, publisher

### Community 125 - "ref_jest_globals"
Cohesion: 0.19
Nodes (8): signal, toRealtimeSignal(), Account, RealtimeTestModule, scan(), Signal, subscribe(), row

### Community 126 - "11. Bổ sung thiết kế để triển khai"
Cohesion: 0.20
Nodes (10): 11.4 Tính liên tục và vòng đời cảnh báo, 11.5.1 Thoát manual_off và ưu tiên firmware (F1/F12), 11.5.2 Tổng ngân sách off mỗi chuyến (F2), 11.5.3 Phục hồi control_seq khi hỏng flash/thay thiết bị (F10), 11.5 Lệnh, outbox và cấu hình hiệu lực, 11.6 Hoàn thành chuyến, độ phủ và bằng chứng giao nhận, 11.7 Đọc dữ liệu, RLS và bí mật, 11.8 Tổng hợp, dung lượng và tác vụ nền (+2 more)

### Community 127 - "simulator-04"
Cohesion: 0.50
Nodes (4): simulator-04, env_file, extends, volumes

### Community 128 - "mqtt_test_protocol.h"
Cohesion: 0.21
Nodes (6): buildStatus(), buildTelemetry(), matchesSyncAck(), tlsServerName(), emit(), main()

### Community 129 - "onMessage"
Cohesion: 0.43
Nodes (7): 9. Lệnh command, cfg đọc/ghi và khóa, onMessage(), publishAck(), publishConfig(), saveConfig(), onMessage()

### Community 137 - "DriverCurrentPage.tsx"
Cohesion: 0.28
Nodes (10): Modal(), ModalProps, AcknowledgeAlertModal(), FinishTripModal(), IncidentModal(), datChuan(), KetQuaDatChuan, TrangThaiNhietDo (+2 more)

### Community 138 - "NotificationsQueryDto"
Cohesion: 0.18
Nodes (5): AlertsQueryDto, AlertVersionDto, NotificationsQueryDto, ReadNotificationDto, ResolveAlertDto

### Community 139 - "alerts-api.integration.test.ts"
Cohesion: 0.17
Nodes (7): AlertsModule, Alert, AlertsTestModule, Notification, Page, request(), write()

### Community 140 - "shipments-api.integration.test.ts"
Cohesion: 0.24
Nodes (9): account(), create(), move(), pending(), request(), Resources, resources(), Shipment (+1 more)

## Knowledge Gaps
- **82 isolated node(s):** `./tsconfig.json`, `./tsconfig.json`, `setpoint`, `tempCritical`, `tempMax` (+77 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1038 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **31 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `App.tsx`, `ShipmentPages.tsx`, `Status Badges Content`, `AuthPages.tsx`, `coldtrack-web/package.json`, `DriverCurrentPage.tsx`, `data.ts`, `dependencies`, `AdminUI.tsx`?**
  _High betweenness centrality (0.128) - this node is a cross-community bridge._
- **What connects `./tsconfig.json`, `./tsconfig.json`, `setpoint` to the rest of the system?**
  _82 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.10463659147869674 - nodes in this community are weakly interconnected._
- **Why does `@playwright/test` connect `@playwright/test` to `coldtrack-web/package.json`, `check-ui-fixes.mjs`?**
  _High betweenness centrality (0.093) - this node is a cross-community bridge._
- **Should `Status Badges Content` be split into smaller, more focused modules?**
  _Cohesion score 0.08852459016393442 - nodes in this community are weakly interconnected._
- **Why does `online()` connect `online` to `trip-segments.integration.test.ts`, `main.cpp`, `Các hàm trong main.cpp`, `5. Hợp đồng MQTT`, `5. Hợp đồng MQTT`, `Cold-chain ESP32 firmware (ESP32 + MQTT)`?**
  _High betweenness centrality (0.073) - this node is a cross-community bridge._
- **Should `ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.4` be split into smaller, more focused modules?**
  _Cohesion score 0.058823529411764705 - nodes in this community are weakly interconnected._