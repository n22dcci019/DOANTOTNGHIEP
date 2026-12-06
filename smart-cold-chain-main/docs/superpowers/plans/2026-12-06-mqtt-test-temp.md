# MQTT temperature test plan

Spec: separate mqtt-test-temp environment; real DS18B20 from current config (GPIO4), no other sensor reads; GPIO32 HIGH commanded OFF, no TEC/SD/commands. Invalid readings become null plus sensor_status error. One publish attempt, retain=false, new UUID and distinct NVS namespace; no erase, upload or commit.

- [x] Validate success/error sample payloads offline against actual ingest schema BEFORE writing firmware changes.
- [x] Add temperature classification and host C++ tests (including -127, 85, non-finite/out-of-range/conversion errors).
- [x] Add a DS18B20-only hardware translation unit reading PIN_DS18B20 directly from config.h; do not include config.h in the networking source or override Wi-Fi secrets.
- [x] Add an opt-in compile branch to shared MQTT runner and separate temp build/NVS namespace. Default mqtt-test behavior stays unchanged.
- [x] Build temp and normal targets, run offline schema/regression checks, review and update graph. Record sizes and COM7 upload command without executing upload.

Sensor policy: require DS18B20 family0x28 and completed conversion; allow up to1s while continuing MQTT loop. Conservatively reject85C as an ambiguous power-on reading; never substitute sentinel/default values. Parasite-powered wiring is not assumed supported: publish null/error if detected. No claim of physical measurement until the user uploads and runs the build.

The user's simulator-result field is blank. This task does not verify or modify ingest, publish test data or claim the backend has been validated by simulator.

Results: sample payload tests passed BEFORE implementation. Actual C++ temperature classification/serialization passed the actual ingest schema, including success and all sentinel/error cases; existing MQTT protocol/ACK tests also passed. Independent read-only review found no issues. GPIO4 still matches config.h; that file was not edited in this task.

Build: mqtt-test regression SUCCESS, Flash904321/RAM47156 (unchanged). Initial temp build failed before compiling sources because the new build directory/.sconsign314.dblite did not exist. Created only the missing .pio/build/mqtt-test-temp directory and reran that environment with --disable-auto-clean; SUCCESS, Flash910097/RAM47236, 148.234s. No files or flash were erased. OneWire2.3.8 emitted existing #undef warnings; library left unchanged. Exact .bin size/hash/object list is in docs/mqtt-test-temp-build.json. Graphify update completed.

Implementation: mqtt-test-temp opts in with MQTT_TEST_WITH_TEMPERATURE=1 and links mqtt_test_temperature.cpp; normal mqtt-test defaults to0 and excludes that driver. New gate is mqtt-temp-v1/attempted, old gate mqtt-test/attempted remains untouched. UUID is generated afresh only after conversion completes or an error result is ready, before the persisted one-shot attempt. Error/null telemetry also consumes this single attempt; no auto replay/rearm.

Reproduce offline checks (from coldtrack-be):

```powershell
node --import tsx ../smart-cold-chain-main/test/mqtt_temperature/check-sample.mjs
node --import tsx ../smart-cold-chain-main/test/mqtt_temperature/check-schema.mjs
node --import tsx ../smart-cold-chain-main/test/mqtt_protocol/check-schema.mjs
```

check-schema executes .pio/host-tests/temperature_test.exe, compiled with g++17 from test/mqtt_temperature/temperature_test.cpp, include paths src and .pio/libdeps/mqtt-test/ArduinoJson/src. It imports only pure backend schemas. Fixture value4.125 is synthetic offline test input and never enters runtime firmware.

User commands from D:\DoAnTotNghiep\smart-cold-chain-main (NOT executed):

```powershell
pio run -e mqtt-test-temp -t upload --upload-port COM7 --disable-auto-clean
pio device monitor -e mqtt-test-temp --port COM7 --baud 115200
```

Expected Serial: actual DS18B20 GPIO/value or null plus error, a fresh telemetry message_id, then matching SYNC-ACK. No sensor read, TLS connection, telemetry publish, ACK receipt or relay feedback measurement was performed on hardware in this task. GPIO32 is commanded HIGH throughout, no TEC/control/commands subscription. Parasite wiring yields null/parasite_power_not_supported; use externally powered DS18B20 for this bench. No config/schema/backend changes, upload or commit.
