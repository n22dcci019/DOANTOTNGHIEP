import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { telemetrySchema } from '../../../coldtrack-be/apps/ingest/src/schemas.ts';
import { samplePayload } from './check-sample.mjs';
import './check-timestamp.mjs';

const program = fileURLToPath(new URL('../../.pio/host-tests/temperature_test.exe', import.meta.url));
const rows = execFileSync(program, { encoding: 'utf8' }).trim().split(/\r?\n/).map(line => JSON.parse(line));
const statuses = ['ok', 'disconnected_or_crc_error', 'power_on_85', 'non_finite', 'out_of_range', 'conversion_timeout'];
assert.equal(rows.length, statuses.length);
rows.forEach((row, i) => {
  telemetrySchema.parse(row.payload);
  assert.equal(row.valid, i === 0);
  assert.deepEqual(row.payload, samplePayload(i === 0 ? 4.125 : null, statuses[i]));
  assert.notEqual(row.payload.temperature_c, -127);
  assert.notEqual(row.payload.temperature_c, 85);
});
console.log('PASS: actual C++ temperature validation/serialization matches ingest schema; sentinel/error cases emit null. No hardware, DB or MQTT access.');
