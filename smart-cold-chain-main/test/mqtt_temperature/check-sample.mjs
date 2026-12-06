import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { telemetrySchema } from '../../../coldtrack-be/apps/ingest/src/schemas.ts';

const base = JSON.parse(readFileSync(new URL('../mqtt_protocol/sample-payloads.json', import.meta.url))).telemetry;
// Synthetic metadata/value is an OFFLINE fixture only, never published or used by firmware.
export function samplePayload(value, status) {
  const payload = structuredClone(base);
  payload.message_id = '3ce44dd0-8fdb-42bf-a098-deff558fca12';
  payload.temperature_c = value;
  payload.sensor_status.temperature_c = status;
  return payload;
}
for (const [value, status] of [[4.125, 'ok'], [null, 'disconnected_or_crc_error'],
  [null, 'power_on_85'], [null, 'conversion_timeout'], [null, 'not_found']]) {
  const payload = samplePayload(value, status);
  telemetrySchema.parse(payload);
  assert.equal(payload.humidity_pct, null);
  assert.equal(payload.door_open, null);
  assert.deepEqual(payload.gps, { fix: false, lat: null, lng: null });
  assert.equal(payload.sensor_status.gps, 'not_sampled');
  assert.equal(payload.relay_state, 'off');
}
console.log('PASS: temperature success/error sample payloads match the actual ingest schema. Offline only; no DB/MQTT access.');
