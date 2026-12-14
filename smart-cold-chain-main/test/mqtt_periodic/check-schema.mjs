import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { telemetrySchema } from '../../../coldtrack-be/apps/ingest/src/schemas.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
mkdirSync(new URL('../../.pio/host-tests/', import.meta.url), { recursive: true });
const executable = fileURLToPath(new URL('../../.pio/host-tests/periodic_test.exe', import.meta.url));
execFileSync('g++', ['-std=c++17', '-Isrc', '-I.pio/libdeps/mqtt-test-temp/ArduinoJson/src',
  'test/mqtt_periodic/periodic_test.cpp', '-o', executable], { cwd: root, stdio: 'pipe' });
const rows = execFileSync(executable, { encoding: 'utf8' }).trim().split(/\r?\n/).map(line => telemetrySchema.parse(JSON.parse(line)));
assert.equal(rows.length, 60);
assert.equal(new Set(rows.map(row => row.message_id)).size, 60);
rows.forEach((row, i) => {
  assert.equal(row.sequence_no, i + 1);
  assert.equal(row.temperature_c, i % 2 === 0 ? 25.5 : null);
  assert.equal(row.sensor_status.temperature_c, i % 2 === 0 ? 'ok' : 'not_found');
  assert.equal(row.humidity_pct, null);
  assert.equal(row.door_open, null);
  assert.deepEqual(row.gps, { fix: false, lat: null, lng: null });
  for (const field of ['humidity_pct', 'door_open', 'gps']) assert.equal(row.sensor_status[field], 'not_sampled');
  assert.equal(row.relay_state, 'off');
});
console.log('PASS: periodic C++ sequence, drop/no-catch-up, duplicate prevention, ACK correlation, 60-slot cap and actual ingest schema (60 payloads). Offline only.');
