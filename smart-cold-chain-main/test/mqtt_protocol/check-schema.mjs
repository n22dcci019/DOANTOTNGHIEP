import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { telemetrySchema, statusSchema } from '../../../coldtrack-be/apps/ingest/src/schemas.ts';
import { samples } from './check-sample.mjs';

// Only pure schemas are imported: no DB, network client or server entrypoint.
for (const name of ['protocol_test.exe', 'protocol_bad_name_test.exe']) {
  const program = fileURLToPath(new URL('../../.pio/host-tests/' + name, import.meta.url));
  const rows = execFileSync(program, { encoding: 'utf8' }).trim().split(/\r?\n/).map(line => JSON.parse(line));
  assert.equal(rows.length, 3);
  for (const row of rows) {
    (row.type === 'telemetry' ? telemetrySchema : statusSchema).parse(row.payload);
    assert.deepEqual(row.payload, row.type === 'telemetry' ? samples.telemetry : samples[row.payload.state]);
  }
  assert.equal(rows.filter(row => row.type === 'telemetry').length, 1);
}
console.log('PASS: actual C++ payload builders match ingest schemas; ACK correlation and both TLS-name variants passed. No network or DB writes.');
