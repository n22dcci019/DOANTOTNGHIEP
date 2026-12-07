import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { telemetrySchema, statusSchema } from '../../../coldtrack-be/apps/ingest/src/schemas.ts';

// Offline fixtures only; imports no ingest service, DB or MQTT client.
export const samples = JSON.parse(readFileSync(new URL('./sample-payloads.json', import.meta.url)));
statusSchema.parse(samples.online);
statusSchema.parse(samples.offline);
telemetrySchema.parse(samples.telemetry);
assert.equal(samples.telemetry.relay_state, 'off');
assert.equal(samples.telemetry.gps.fix, false);
assert.equal(samples.telemetry.sensor_status.gps, 'not_sampled');
assert.equal(telemetrySchema.safeParse({ ...samples.telemetry, unknown_field: true }).success, false);
assert.equal(telemetrySchema.safeParse({ ...samples.telemetry, gps: { fix: null, lat: null, lng: null } }).success, false);
assert.equal(telemetrySchema.safeParse({ ...samples.telemetry, measured_at_device: null }).success, false);
console.log('PASS: online/offline status and agreed null-sensor telemetry match the actual ingest schemas. Offline only; no DB/MQTT access.');
