import 'reflect-metadata';
import { afterAll, describe, expect, it } from '@jest/globals';
import { createDecipheriv, randomBytes, randomUUID } from 'node:crypto';
import { NetworkService, sealNetworkCommand } from '../apps/api/src/devices/network.service.js';
import { eventSchema } from '../apps/ingest/src/schemas.js';
import { networkRequest } from '../libs/network.js';

const key = randomBytes(32);
const device = 'FIXTURE-' + randomBytes(5).toString('hex');
const keyName = 'NETWORK_KEY_' + device.replace('-', '_');
process.env[keyName] = key.toString('hex');
afterAll(() => { delete process.env[keyName]; });

describe('ESP32 network changes', () => {
  const credentials = { ssid: 'Kho lạnh', password: ' password ' };
  const request = { type: 'set_wifi', ...credentials };

  it('matches the firmware GCM layout and authenticates the command lifetime', () => {
    const issued = new Date();
    const { payload, expires } = sealNetworkCommand(device, request, issued);
    expect(expires.getTime() - issued.getTime()).toBe(120000);
    expect(JSON.stringify(payload)).not.toContain(credentials.password);
    expect(JSON.stringify(payload)).not.toContain(credentials.ssid);
    const bytes = Buffer.from(payload.box, 'base64');
    function open(expiry: string) {
      const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
      decipher.setAuthTag(bytes.subarray(12, 28));
      decipher.setAAD(Buffer.from([device, payload.command_id, payload.type, payload.issued_at, expiry].join('|')));
      return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString());
    }
    expect(open(payload.expires_at)).toEqual(credentials);
    expect(() => open(payload.issued_at)).toThrow();
    const scan = sealNetworkCommand(device, { type: 'scan_wifi' }, issued);
    expect(scan.expires.getTime() - issued.getTime()).toBe(30000);
  });

  it('checks UTF-8 byte lengths and rejects misplaced credentials', () => {
    expect(networkRequest.safeParse({ ...request, ssid: 'ộ'.repeat(11) }).success).toBe(false);
    expect(networkRequest.safeParse({ ...request, password: 'a'.repeat(64) }).success).toBe(false);
    expect(networkRequest.safeParse({ ...request, type: 'scan_wifi' }).success).toBe(false);
    expect(networkRequest.safeParse({ ...request, password: 'a'.repeat(63) }).success).toBe(true);
    expect(() => sealNetworkCommand('UNPROVISIONED-TEST', request, new Date())).toThrow();
  });

  it('rejects driver changes even with device read permission', async () => {
    const service = new NetworkService({} as never);
    const driver = { roleCode: 'driver', userId: randomUUID(), permissions: ['devices.read'] };
    await expect(service.enqueue(driver, randomUUID(), request)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(service.read(driver, randomUUID())).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('rejects passwords in network reports before ingestion', () => {
    const payload = { mode: 'AUTO', transport: '4g', ssid: null, rssi: null, cellular_ready: true,
      saved: ['Kho'], scan_id: null, nearby: [] };
    const event = { type: 'network_status', schema_version: 1, device_code: device, event_id: randomUUID(), payload };
    expect(eventSchema.safeParse(event).success).toBe(true);
    expect(eventSchema.safeParse({ ...event, payload: { ...payload, password: 'secret' } }).success).toBe(false);
  });
});
