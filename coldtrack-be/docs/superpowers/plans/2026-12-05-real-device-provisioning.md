# Real device provisioning implementation plan

Goal: add explicit provisioning for one existing non-simulated device without issuing real credentials or syncing the live broker in this session.

Spec: user-approved provisioning proposal and restart of API, ingest, publisher, backend broker only. No DB reset/seed, volume deletion, compose/cert/firewall changes, firmware upload, commit, or broker-test startup.

- [x] Start the four authorized containers; verify API health, DB and MQTT connectivity. Read-only device/vehicle/trip/credential inventory, recommend an identity and wait for user selection before issuing anything.
- [x] Add tests first using an isolated temporary PostgreSQL instance and temporary filesystem root. Never use DATABASE_URL or reset the working database. Preserve existing SIM provisioning behavior.
- [x] Add safe identity validation, scoped real-device credential provisioning and explicit CLI. Share credential lifecycle logic with the SIM path to preserve pending-file recovery, rotation, and revocation behavior.
- [x] Extend broker sync to accept real identities from DB, preserve SIM ACL, restrict real device command subscription for the initial bench. No sync on real-device provisioning; only report that a separate sync is needed.
- [x] Run only isolated tests plus typecheck/lint, inspect diffs and unchanged operational config hashes, update graphify. Do not run existing npm test/test:mqtt scripts (they reset the working database or sync the live broker).

Verification must cover: safe path and reserved usernames; refusal of simulated/disabled/unknown target; initial issue, repeat, rotation, revocation and pending-file recovery; unchanged SIM credentials/ACL; real-device ACL scoped to its own topics; no plaintext in DB; no live DB/filesystem default in tests. Hardware and live credential issuance remain pending.

Result: 10/10 isolated tests passed (18.314s); TypeScript test compilation and ESLint for all changed code/test files passed. Tests used only temporary filesystem roots and disposable postgres:17-alpine at 127.0.0.1:61118/coldtrack_provision_test, data on tmpfs. No live issuance or sync performed. Existing npm test/test:mqtt were not run.

Review: independent read-only review completed. Added case-collision guards for Windows paths and rejected URL query/fragment overrides in local/test DB endpoint validation. Configured local DB URL was checked to have no query options, without printing it.

Operations: API healthy and HTTP200/db:ok; ingest and publisher DB SELECT1 and authenticated TLS probes passed. Ingest has established DB/MQTT sockets; publisher has DB socket and uses short-lived MQTT connections. Four authorized services remained running with restart count0; broker-test stayed stopped. Read-only inventory: docs/real-device-inventory.json, 21 real devices with no credential records. CT-001 has vehicle DEMO-CT-001 and an open assignment, no trips or trip sessions. Twenty RT38 devices each have a completed trip and current vehicle, no assignment-history records or credentials.

User selected CT-001 for ESP32. Selection does not authorize credential issuance in this session; no device, vehicle or trip association was changed.
