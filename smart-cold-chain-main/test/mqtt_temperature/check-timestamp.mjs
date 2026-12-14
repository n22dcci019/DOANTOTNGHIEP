import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const output = new URL('../../.pio/host-tests/', import.meta.url);
mkdirSync(output, { recursive: true });
// Compile the production function itself with a sensor that advances the clock.
const source = readFileSync(new URL('../../src/mqtt_test.cpp', import.meta.url), 'utf8');
const publishOnce = source.match(/static void publishOnce\(\) \{[\s\S]*?\n\}\r?\n\r?\nvoid setup\(\)/)?.[0]
  .replace(/\r?\n\r?\nvoid setup\(\)$/, '');
assert.ok(publishOnce, 'production publishOnce function must be found');
const harness = `
#include <cassert>
#include <ctime>
#include <string>
#include "mqtt_test_protocol.h"
#include "mqtt_test_temperature.h"
#define MQTT_TEST_WITH_TEMPERATURE 1
// Windows host shim; the ESP32 build uses its SDK's gmtime_r.
static tm* hostUtc(const time_t* value, tm* out) { *out=*std::gmtime(value); return out; }
#define gmtime_r hostUtc
static time_t clockUtc = 1796545520;
static bool sensorReady = true, sensorValid = true;
static time_t readClock(time_t*) { return clockUtc; }
static uint32_t millis() { return 20000; }
static int64_t esp_timer_get_time() { return 20000000; }
namespace MqttTest {
unsigned temperatureGpio() { return 4; }
bool pollTemperature(TemperatureSample& out) {
  clockUtc += 2;
  out = sensorValid ? classifyTemperature(25.0f) : temperatureError("not_found");
  return sensorReady;
}
}
static bool attempted=false, timeReady=true, currentAttempt=false, stopped=false;
static uint32_t publishedAt=0;
static char bootId[37]="0dae5539-b2e2-45df-ac67-4ac45d729bc7", messageId[37]={};
static const char* TELEMETRY_TOPIC="devices/CT-001/telemetry";
static void halt(const char*) { stopped=true; }
static void uuid(char* out) { strcpy(out,"dd91c779-a12b-4619-82fe-da8a6df03b99"); }
static size_t encode(const JsonDocument& d,char* out,size_t cap) { return serializeJson(d,out,cap); }
struct { template<class... T> void printf(const char*,T...) {} } Serial;
struct {
  size_t putString(const char*,const char*) { return 36; }
  size_t putBool(const char*,bool) { return 1; }
} storage;
struct {
  int count=0;
  bool retained=true;
  std::string payload;
  bool publish(const char*,const uint8_t* bytes,size_t length,bool retain) {
    ++count; retained=retain; payload.assign(reinterpret_cast<const char*>(bytes),length); return true;
  }
} mqtt;
#define time readClock
${publishOnce}
#undef time
int main() {
  timeReady=false; publishOnce(); assert(stopped && mqtt.count==0);
  timeReady=true; stopped=false; sensorReady=false;
  publishOnce(); assert(!attempted && mqtt.count==0);
  sensorReady=true;
  publishOnce(); assert(mqtt.count==1 && !mqtt.retained);
  JsonDocument d; assert(!deserializeJson(d,mqtt.payload));
  tm utc={}; gmtime_r(&clockUtc,&utc); char expected[32];
  strftime(expected,sizeof(expected),"%Y-%m-%dT%H:%M:%SZ",&utc);
  assert(strcmp(d["measured_at_device"],expected)==0);
  assert(d["monotonic_ms"]==20000 && d["temperature_c"]==25.0f);
  publishOnce(); assert(mqtt.count==1);
  attempted=false; sensorValid=false; mqtt.count=0;
  publishOnce(); assert(mqtt.count==1);
  assert(!deserializeJson(d,mqtt.payload)); assert(d["temperature_c"].isNull());
  gmtime_r(&clockUtc,&utc); strftime(expected,sizeof(expected),"%Y-%m-%dT%H:%M:%SZ",&utc);
  assert(strcmp(d["measured_at_device"],expected)==0);
}
`;
const cpp = fileURLToPath(new URL('timestamp_test.cpp', output));
const executable = fileURLToPath(new URL('timestamp_test.exe', output));
writeFileSync(cpp, harness);
execFileSync('g++', ['-std=c++17', '-Isrc', '-I.pio/libdeps/mqtt-test-temp/ArduinoJson/src', cpp, '-o', executable], { cwd: root, stdio: 'pipe' });
execFileSync(executable, { stdio: 'pipe' });
console.log('PASS: production publishOnce timestamps completed/error readings after sensor polling, waits for readiness, and publishes once without retain. Offline only.');
