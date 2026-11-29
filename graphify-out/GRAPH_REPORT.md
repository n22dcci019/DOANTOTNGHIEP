# Graph Report - DoAnTotNghiep  (2026-11-29)

## Corpus Check
- 229 files · ~170,959 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 24 file(s) not represented in the graph (top: (none) 9, .css 7, .conf 3)

## Summary
- 1989 nodes · 4991 edges · 125 communities (99 shown, 26 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 84 edges (avg confidence: 0.9)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `49ab39ea`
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
- adminService.ts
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
- relay-commands.integration.test.ts
- pending
- asService
- Project Setup Guide
- .create
- GuardFixtureController
- adminService.ts
- trips-api.integration.test.ts
- .create
- React Lint Rules
- mqtt-credentials.integration.test.ts
- Demo Environment Flags
- Cold Chain Architecture
- ApiRequest
- 11. Bổ sung thiết kế để triển khai
- BE-0: Đặc tả thiết kế backend ColdTrack
- MutationDto
- api-guard.integration.test.ts
- NguoiDung
- schema.ts
- 5. Hợp đồng MQTT
- publisher.ts
- main.cpp
- HealthController
- RequirePermission
- Graphify Navigation Rules
- HTML Document Shell
- coldtrack-be/package.json
- TypeScript Project References
- AdminService
- ShipmentsService
- profiles-invitations.integration.test.ts
- 11. Bổ sung thiết kế để triển khai
- 11. Bổ sung thiết kế để triển khai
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
- ref_node_crypto
- ColdTrack
- ApiError
- vite.config.ts
- approved
- 2. Tài khoản, hồ sơ và quyền
- 5. Thời gian, ingest và SD
- 10. Simulator, giữ dữ liệu và giới hạn Free
- 3. ERD
- 9. GPS và Realtime
- dependencies
- scripts
- check-ui-fixes.mjs
- .proof
- ingest.ts
- AuthPages.tsx
- DriverService
- UpdateProfileDto
- alerts-api.integration.test.ts
- types.ts
- Reading
- CustomerService
- TripProofDto
- mosquitto
- ProofUploadInterceptor
- Cold-chain ESP32 firmware (ESP32 + MQTT)
- AlertLevel
- Lightning Favicon Asset
- Reusable Icon Sprite
- Layered Hero Illustration
- React Branding Asset
- Vite Branding Asset
- scripts
- @eslint/js
- compilerOptions
- AlertEvt
- dependencies
- Các bước
- api
- BE-1-BE-3-implementation-plan.md
- api/auth.ts
- tsconfig.build.json
- .prettierrc.json
- tsconfig.test.json
- scripts
- sampleAndQueue
- Config
- netTask
- IdempotencyInterceptor
- @nestjs/swagger
- DatabaseLifecycle
- zod
- engines
- gen-certs.sh script
- test-tls.sh

## God Nodes (most connected - your core abstractions)
1. `ApiError` - 49 edges
2. `ApiRequest` - 48 edges
3. `react` - 48 edges
4. `App()` - 43 edges
5. `scripts` - 42 edges
6. `StatePanel()` - 40 edges
7. `numberVi()` - 39 edges
8. `RequirePermission()` - 39 edges
9. `temperatureVi()` - 38 edges
10. `@nestjs/common` - 37 edges

## Surprising Connections (you probably didn't know these)
- `4. Ma trận quyền` --references--> `pending()`  [INFERRED]
  BE-0-backend-spec-v0.4.md → coldtrack-be/test/shipments-api.integration.test.ts
- `11.1 Quy ước dữ liệu và giao dịch` --references--> `approved()`  [INFERRED]
  BE-0-backend-spec-review.md → coldtrack-be/test/shipments-api.integration.test.ts
- `11.2 Hợp đồng HTTP API tối thiểu` --references--> `approved()`  [INFERRED]
  BE-0-backend-spec-review.md → coldtrack-be/test/shipments-api.integration.test.ts
- `3. Bảng và ràng buộc chính` --references--> `pending()`  [INFERRED]
  BE-0-backend-spec-review.md → coldtrack-be/test/shipments-api.integration.test.ts
- `4. Ma trận quyền` --references--> `pending()`  [INFERRED]
  BE-0-backend-spec-review.md → coldtrack-be/test/shipments-api.integration.test.ts

## Import Cycles
- None detected.

## Communities (125 total, 26 thin omitted)

### Community 0 - "driverTypes.ts"
Cohesion: 0.16
Nodes (22): DRIVER_HISTORY_OWNERS, DRIVER_MOCK, DRIVER_RESOURCE_IDS, driverMockConfig(), driverRuntime(), initialDriverSettings(), adminService, createDriverRepository() (+14 more)

### Community 1 - "Shared Admin Components"
Cohesion: 0.08
Nodes (120): App(), HomeRedirect(), OverviewAlias(), AuthProvider(), NotFoundPage(), BackLink(), Chart(), DataGate() (+112 more)

### Community 2 - "BE-0: Đặc tả thiết kế backend ColdTrack"
Cohesion: 0.17
Nodes (12): 0. Giả định và giá trị khởi đầu, 10. Chờ xác nhận, 12. Quyết định chờ chủ đồ án, 13. Đối chiếu rà soát, 14. Nghiệm thu bổ sung v0.4, 1. Kiến trúc và ranh giới truy cập, 2. ERD, 4. Ma trận quyền (+4 more)

### Community 3 - "Status Badges Content"
Cohesion: 0.09
Nodes (47): Badge(), BadgeProps, BadgeVariant, getVariantFromStatus(), variantStyles, landingContent, LANDING_MOCK_OPTIONS, LANDING_TESTIMONIALS (+39 more)

### Community 4 - "ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.4"
Cohesion: 0.06
Nodes (31): 1. Phạm vi và thông số, 2. Kiến trúc và phân quyền, 3. Schema tối thiểu, 4.1 Dải nhiệt, 4.2 Relay tay, 4.3 Telemetry và giờ, 4. MQTT và firmware, 5. API BE-2 và tổng tắt tay (+23 more)

### Community 5 - "ColdTrack Backend"
Cohesion: 0.10
Nodes (21): Bước 0.1 — API, Bước 0.2 — Docker Compose TLS, Bước 1.1 — Baseline tài khoản, Bước 1.2 — Xe, thiết bị và phân công, Bước 1.3 — Lô, chuyến, giao nhận và phiên thiết bị, Bước 1.8 — Seed demo và kiểu Kysely, Bước 1.9 — MQTT TLS, Bước 2.1 — Guard API (+13 more)

### Community 6 - "Product Interface Rules"
Cohesion: 0.07
Nodes (8): Badge, ColdTrack Web: Quy tắc nghiệp vụ và từ vựng, Drawer, Header, Modal, Sidebar, StatCard, Table

### Community 7 - "adminService.ts"
Cohesion: 0.19
Nodes (14): CUSTOMER_HISTORY_OWNERS, TemperatureConfig, input(), CustomerConfig, CustomerSettings, CustomerShipment, CustomerSource, CustomerTrip (+6 more)

### Community 8 - "coldtrack-web/package.json"
Cohesion: 0.12
Nodes (21): devDependencies, jsdom@^29.1.1, oxlint@^1.89.0, @testing-library/react@^16.3.3, @testing-library/user-event@^14.6.8, @types/node@^24.19.2, @types/react@^19.3.0, @types/react-dom@^19.3.0 (+13 more)

### Community 9 - "Driver Implementation Handoff"
Cohesion: 0.09
Nodes (8): B4 — Tài xế ColdTrack Web, datChuan, DRIVER_HISTORY_OWNERS, DRIVER_RESOURCE_IDS, DriverProvider, DriverRepository, DriverService, trangThaiNhietDo

### Community 10 - "ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.3"
Cohesion: 0.15
Nodes (13): BE-1 — Nền dữ liệu, quyền và môi trường, BE-2 — API nghiệp vụ, transaction và lệnh, BE-3 — Ingest, firmware contract, cảnh báo và demo đầu-cuối, C2. Đồng bộ trạng thái máy nén, C3. Ingest chạy ở đâu, chi phí và rủi ro?, C4. Realtime: bảng, kênh và kết nối, C5. Công cụ truy vấn và chống lệch schema, C6. Simulator chạy và kiểm thử thế nào? (+5 more)

### Community 11 - "data.ts"
Cohesion: 0.15
Nodes (15): open(), MOCK_CANH_BAO, MOCK_LICH_SU, MOCK_LO_HANG, MOCK_NHAT_KY, MOCK_THONG_KE, MOCK_USERS, MOCK_XE (+7 more)

### Community 12 - "Frontend TypeScript Configuration"
Cohesion: 0.10
Nodes (19): compilerOptions, allowArbitraryExtensions, allowImportingTsExtensions, erasableSyntaxOnly, jsx, lib, module, moduleDetection (+11 more)

### Community 13 - "CreateShipmentDto"
Cohesion: 0.21
Nodes (7): AssignShipmentDto, CreateShipmentDto, RejectShipmentDto, ShipmentVersionDto, UpdateShipmentDto, Principal, Shipment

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

### Community 21 - "relay-commands.integration.test.ts"
Cohesion: 0.05
Nodes (41): AppModule, createApi(), DevicesModule, HealthModule, RelayCommandsModule, ShipmentsModule, TemperatureConfigsModule, ApiModule (+33 more)

### Community 22 - "pending"
Cohesion: 0.11
Nodes (20): 0. Giả định và giá trị khởi đầu, 10. Chờ xác nhận, 12. Phiếu rà soát của chủ đồ án, 1. Kiến trúc và ranh giới truy cập, 2. ERD, 4. Ma trận quyền, 6. State machines, 7. Quy tắc nghiệp vụ (+12 more)

### Community 23 - "asService"
Cohesion: 0.18
Nodes (5): AccountsService, invitationHash(), isUniqueConflict(), asService(), canonicalJson()

### Community 24 - "Project Setup Guide"
Cohesion: 0.25
Nodes (6): Oxlint, React, React + TypeScript + Vite, SWC, TypeScript, Vite

### Community 25 - ".create"
Cohesion: 0.11
Nodes (3): CreateRelayCommandDto, RelayCommandsController, RelayCommandsService

### Community 27 - "adminService.ts"
Cohesion: 0.18
Nodes (17): ADMIN_MOCK_OPTIONS, createAdminMockData(), customerMockConfig(), initialCustomerSettings(), change(), fillValid(), Identity(), setup() (+9 more)

### Community 28 - "trips-api.integration.test.ts"
Cohesion: 0.14
Nodes (15): TripsModule, account(), depart(), Fixture, fixture(), get(), JPEG, PNG (+7 more)

### Community 29 - ".create"
Cohesion: 0.12
Nodes (3): CreateTemperatureConfigDto, TemperatureConfigsController, TemperatureConfigsService

### Community 30 - "React Lint Rules"
Cohesion: 0.33
Nodes (5): plugins, rules, react/only-export-components, react/rules-of-hooks, $schema

### Community 31 - "mqtt-credentials.integration.test.ts"
Cohesion: 0.14
Nodes (14): as(), ca, clients, db, delivered(), deniedWrite(), login(), marker() (+6 more)

### Community 32 - "Demo Environment Flags"
Cohesion: 0.33
Nodes (6): VITE_DEMO, VITE_DEMO, VITE_DEMO, VITE_DEMO, VITE_DEMO, VITE_DEMO

### Community 33 - "Cold Chain Architecture"
Cohesion: 0.33
Nodes (6): Audit log, coi lại giao thức MQTT : mosquitto mqtt, ETA, GPS, MQTT, Proof of Delivery

### Community 34 - "ApiRequest"
Cohesion: 0.19
Nodes (5): AccountsController, ShipmentsController, RequirePermission(), ApiRequest, IDEMPOTENT

### Community 35 - "11. Bổ sung thiết kế để triển khai"
Cohesion: 0.18
Nodes (11): 11.3 Thời gian, gửi bù và phân chuyến, 11.4 Tính liên tục và vòng đời cảnh báo, 11.5.1 Thoát manual_off và ưu tiên firmware (F1/F12), 11.5.2 Tổng ngân sách off mỗi chuyến (F2), 11.5.3 Phục hồi control_seq khi hỏng flash/thay thiết bị (F10), 11.5 Lệnh, outbox và cấu hình hiệu lực, 11.6 Hoàn thành chuyến, độ phủ và bằng chứng giao nhận, 11.7 Đọc dữ liệu, RLS và bí mật (+3 more)

### Community 36 - "BE-0: Đặc tả thiết kế backend ColdTrack"
Cohesion: 0.18
Nodes (11): 0. Giả định và giá trị khởi đầu, 10. Chờ xác nhận, 12. Quyết định chờ chủ đồ án, 13. Đối chiếu rà soát, 14. Nghiệm thu bổ sung v0.3, 1. Kiến trúc và ranh giới truy cập, 2. ERD, 6. State machines (+3 more)

### Community 38 - "api-guard.integration.test.ts"
Cohesion: 0.11
Nodes (7): AuthGuard, ALGORITHMS, JwtVerifier, TestAppModule, fixtureState, GuardFixturesModule, jose

### Community 39 - "NguoiDung"
Cohesion: 0.20
Nodes (4): LoHang, NguoiDung, CustomerRepository, DriverRepository

### Community 40 - "schema.ts"
Cohesion: 0.05
Nodes (40): AccountAccess, AccountInvitations, AlertEvents, Alerts, AuditLogs, CustomerShipmentsView, CustomerTripsView, DeliveryProofs (+32 more)

### Community 41 - "5. Hợp đồng MQTT"
Cohesion: 0.29
Nodes (7): 5.1 Topic, 5.2 Payload telemetry, 5.3 Sync ACK, 5.4 Lệnh điều khiển, 5.5 Time-sync, 5.6 Quyền ACL (Mosquitto), 5. Hợp đồng MQTT

### Community 42 - "publisher.ts"
Cohesion: 0.15
Nodes (9): env, pool, publisher, Command, Event, publishCommand(), Publisher, publisherTransport() (+1 more)

### Community 43 - "main.cpp"
Cohesion: 0.11
Nodes (7): ensureMqtt(), loadConfig(), onMessage(), publishAck(), publishConfig(), saveConfig(), setup()

### Community 45 - "RequirePermission"
Cohesion: 0.09
Nodes (5): AlertsQueryDto, NotificationsQueryDto, AlertsController, NotificationsController, AlertsService

### Community 46 - "Graphify Navigation Rules"
Cohesion: 0.67
Nodes (3): graphify, graphify query, graphify update

### Community 47 - "HTML Document Shell"
Cohesion: 0.67
Nodes (3): <!doctype html>, ColdTrack, Inter

### Community 48 - "coldtrack-be/package.json"
Cohesion: 0.09
Nodes (31): devDependencies, eslint@^10.15.0, jest@^30.5.2, kysely-codegen@0.20.0, prettier@3.10.1, supabase@3.1.0, tsx@4.23.15, @types/express@5.0.6 (+23 more)

### Community 51 - "ShipmentsService"
Cohesion: 0.25
Nodes (3): isUnique(), ShipmentsService, ApiError

### Community 52 - "profiles-invitations.integration.test.ts"
Cohesion: 0.09
Nodes (11): AccountsModule, errorStatus, EMAIL_SENDER, EmailMessage, EmailModule, EmailSender, MailpitEmailSender, NoopEmailSender (+3 more)

### Community 53 - "11. Bổ sung thiết kế để triển khai"
Cohesion: 0.20
Nodes (10): 11.1 Quy ước dữ liệu và giao dịch, 11.2 Hợp đồng HTTP API tối thiểu, 11.3 Thời gian, gửi bù và phân chuyến, 11.4 Tính liên tục và vòng đời cảnh báo, 11.5 Lệnh, outbox và cấu hình hiệu lực, 11.6 Hoàn thành chuyến và bằng chứng giao nhận, 11.7 Đọc dữ liệu, RLS và bí mật, 11.8 Tổng hợp, dung lượng và tác vụ nền (+2 more)

### Community 54 - "11. Bổ sung thiết kế để triển khai"
Cohesion: 0.25
Nodes (8): 11.3 Thời gian, gửi bù và phân chuyến, 11.4 Tính liên tục và vòng đời cảnh báo, 11.5 Lệnh, outbox và cấu hình hiệu lực, 11.6 Hoàn thành chuyến, độ phủ và bằng chứng giao nhận, 11.7 Đọc dữ liệu, RLS và bí mật, 11.8 Tổng hợp, dung lượng và tác vụ nền, 11.9 Nghiệm thu bổ sung, 11. Bổ sung thiết kế để triển khai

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
Cohesion: 0.29
Nodes (7): 5.1 Topic, 5.2 Payload telemetry, 5.3 Sync ACK, 5.4 Lệnh điều khiển, 5.5 Time-sync, 5.6 Quyền ACL (Mosquitto), 5. Hợp đồng MQTT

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
Cohesion: 0.21
Nodes (10): ApiErrorFilter, bootstrap(), Environment, loadEnvironment(), optionalValue, port, positiveInt, schema (+2 more)

### Community 66 - "ColdTrack — Thiết kế backend MVP để duyệt"
Cohesion: 0.22
Nodes (9): 11. Vận hành, Storage và kiểm thử, 12. Thứ tự triển khai và điểm duyệt, 13. Nguồn kỹ thuật, 1. Phạm vi và công nghệ, 4. Vòng đời và ghi nghiệp vụ, 6. Cấu hình hiện tại và mặc định firmware, 7. MQTT, outbox và điều khiển tài xế, 8. Cảnh báo (+1 more)

### Community 67 - "ref_node_crypto"
Cohesion: 0.04
Nodes (51): device, env, mqtt, brokerConfig, databaseAddress, db, deviceFile, envFile (+43 more)

### Community 68 - "ColdTrack"
Cohesion: 0.33
Nodes (4): Backend, Chạy frontend web, ColdTrack, Cấu trúc dự án

### Community 70 - "vite.config.ts"
Cohesion: 0.22
Nodes (7): @tailwindcss/vite@^4.3.3, vite@^8.3.5, @vitejs/plugin-react@^6.1.2, checkoutKey, @tailwindcss/vite, vite, @vitejs/plugin-react

### Community 71 - "approved"
Cohesion: 0.25
Nodes (11): 3. Bảng và ràng buộc chính, 11.1 Quy ước dữ liệu và giao dịch, 11.2 Hợp đồng HTTP API tối thiểu, 3. Bảng và ràng buộc chính, 11.1 Quy ước dữ liệu và giao dịch, 11.2 Hợp đồng HTTP API tối thiểu, 3. Bảng và ràng buộc chính, device() (+3 more)

### Community 72 - "2. Tài khoản, hồ sơ và quyền"
Cohesion: 0.50
Nodes (4): 2.1. Nguồn quyền, 2.2. Ma trận quyền, 2.3. Ranh giới dữ liệu, 2. Tài khoản, hồ sơ và quyền

### Community 73 - "5. Thời gian, ingest và SD"
Cohesion: 0.50
Nodes (4): 5.1. Định dạng bản tin, 5.2. Pipeline, 5.3. Mất kết nối và SD đầy, 5. Thời gian, ingest và SD

### Community 74 - "10. Simulator, giữ dữ liệu và giới hạn Free"
Cohesion: 0.67
Nodes (3): 10.1. Simulator demo, 10.2. Chính sách dung lượng tạm thời, 10. Simulator, giữ dữ liệu và giới hạn Free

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

### Community 81 - "ingest.ts"
Cohesion: 0.09
Nodes (26): canonical(), Drop, hash(), Ingest, Log, client, env, ingest (+18 more)

### Community 82 - "AuthPages.tsx"
Cohesion: 0.06
Nodes (46): AuthContext, AuthContextType, useAuth(), open(), ForbiddenPage(), GuestRoute(), allowedPaths, postLoginDestination() (+38 more)

### Community 84 - "UpdateProfileDto"
Cohesion: 0.17
Nodes (4): AcceptInvitationDto, InviteDto, UpdateProfileDto, class-transformer

### Community 85 - "alerts-api.integration.test.ts"
Cohesion: 0.17
Nodes (7): AlertsModule, Alert, AlertsTestModule, Notification, Page, request(), write()

### Community 86 - "types.ts"
Cohesion: 0.29
Nodes (5): ChuyenLichSu, MucDoCanhBao, TrangThaiLoHang, TrangThaiXe, HistoryTrip

### Community 88 - "Reading"
Cohesion: 0.18
Nodes (13): bufferToSD(), buildJson(), publishReading(), Reading, alert, door, gpsFix, hum (+5 more)

### Community 89 - "CustomerService"
Cohesion: 0.21
Nodes (5): DemoState, CustomerContext, Value, CustomerData, CustomerService

### Community 90 - "TripProofDto"
Cohesion: 0.31
Nodes (3): TripNotesDto, TripProofDto, TripVersionDto

### Community 91 - "mosquitto"
Cohesion: 0.20
Nodes (9): container_name, image, ports, restart, volumes, services, mosquitto, volumes (+1 more)

### Community 94 - "Cold-chain ESP32 firmware (ESP32 + MQTT)"
Cohesion: 0.29
Nodes (6): 1. Chạy Mosquitto, 2. Đấu nối (ESP32 DevKit V1), 3. Topic MQTT, 4. Test, 5. Lưu ý, Cold-chain ESP32 firmware (ESP32 + MQTT)

### Community 95 - "AlertLevel"
Cohesion: 0.29
Nodes (7): AlertLevel, AL_CRITICAL, AL_DOOR, AL_HIGH, AL_LOW, AL_OK, AL_SENSOR

### Community 101 - "scripts"
Cohesion: 0.05
Nodes (42): scripts, build, check:local, db:migration, db:reset, db:seed, db:start, db:start:full (+34 more)

### Community 102 - "@eslint/js"
Cohesion: 0.40
Nodes (4): @eslint/js@^10.0.1, typescript-eslint@^8.73.0, @eslint/js, typescript-eslint

### Community 103 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, emitDecoratorMetadata, esModuleInterop, experimentalDecorators, forceConsistentCasingInFileNames, module, moduleResolution, outDir (+8 more)

### Community 104 - "AlertEvt"
Cohesion: 0.33
Nodes (6): AlertEvt, level, temp, ts, publishAlert(), r2()

### Community 105 - "dependencies"
Cohesion: 0.09
Nodes (23): dependencies, class-transformer@0.5.1, class-validator@0.15.1, dotenv@18.0.10, helmet@8.3.0, jose@6.2.17, kysely@0.29.8, mqtt@5.16.1 (+15 more)

### Community 106 - "Các bước"
Cohesion: 0.20
Nodes (9): BE-1: Dữ liệu, quyền, môi trường, BE-2: API, giao dịch, publisher, BE-3: Ingest, cảnh báo, simulator, demo, Các bước, Firmware (song song), Giai đoạn 0: Nền tảng, Kế hoạch triển khai backend ColdTrack, Quy tắc thực hiện (+1 more)

### Community 107 - "api"
Cohesion: 0.18
Nodes (11): healthcheck, init, ports, restart, volumes, interval, retries, start_period (+3 more)

### Community 108 - "BE-1-BE-3-implementation-plan.md"
Cohesion: 0.20
Nodes (6): BE-1 — Dữ liệu, quyền và môi trường, BE-2 — API, giao dịch và publisher, BE-3 — Firmware contract, ingest, simulator và demo, Bàn giao và giới hạn lượt này, Ghi chú thay đổi, Quyết định hiện hành

### Community 109 - "api/auth.ts"
Cohesion: 0.17
Nodes (21): AlertVersionDto, ReadNotificationDto, ResolveAlertDto, Principal, Principal, Principal, Principal, PERMISSIONS (+13 more)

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

## Knowledge Gaps
- **82 isolated node(s):** `level`, `temp`, `ts`, `./tsconfig.json`, `./tsconfig.json` (+77 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 881 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **26 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `Shared Admin Components` to `Status Badges Content`, `coldtrack-web/package.json`, `data.ts`, `dependencies`, `AuthPages.tsx`, `CustomerService`, `adminService.ts`?**
  _High betweenness centrality (0.141) - this node is a cross-community bridge._
- **What connects `level`, `temp`, `ts` to the rest of the system?**
  _82 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Shared Admin Components` be split into smaller, more focused modules?**
  _Cohesion score 0.07833850931677018 - nodes in this community are weakly interconnected._
- **Why does `@playwright/test` connect `@playwright/test` to `coldtrack-web/package.json`, `check-ui-fixes.mjs`?**
  _High betweenness centrality (0.082) - this node is a cross-community bridge._
- **Should `Status Badges Content` be split into smaller, more focused modules?**
  _Cohesion score 0.09497882637628555 - nodes in this community are weakly interconnected._
- **Why does `pending()` connect `pending` to `BE-0: Đặc tả thiết kế backend ColdTrack`, `relay-commands.integration.test.ts`, `Các bước`, `approved`?**
  _High betweenness centrality (0.077) - this node is a cross-community bridge._
- **Should `ColdTrack — Plan BE-1 đến BE-3 theo BE-0 v0.4` be split into smaller, more focused modules?**
  _Cohesion score 0.06060606060606061 - nodes in this community are weakly interconnected._