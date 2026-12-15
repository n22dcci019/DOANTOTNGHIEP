import { z } from 'zod';

export const networkTypes = ['scan_wifi', 'get_network_status', 'set_wifi', 'set_network_mode'] as const;
const ssid = z.string().min(1).refine(value =>
  value.trim() !== '' && !/[\u0000-\u001f\u007f]/.test(value) && Buffer.byteLength(value) <= 32);
const mode = z.enum(['AUTO', 'WIFI_ONLY', '4G_ONLY']);
const rssi = z.number().int().min(-127).max(0);

export const networkRequest = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('get_network_status') }),
  z.strictObject({ type: z.literal('scan_wifi') }),
  z.strictObject({ type: z.literal('set_network_mode'), mode }),
  z.strictObject({
    type: z.literal('set_wifi'), ssid,
    password: z.string().refine(value => !value.includes('\0') &&
      (value === '' || (Buffer.byteLength(value) >= 8 && Buffer.byteLength(value) <= 63))),
  }),
]);

export const networkSnapshot = z.strictObject({
  mode, transport: z.enum(['wifi', '4g']),
  ssid: ssid.nullable(), rssi: rssi.nullable(), cellular_ready: z.boolean(),
  saved: z.array(ssid).max(5),
  scan_id: z.uuid().nullable(),
  nearby: z.array(z.strictObject({ ssid, rssi, secured: z.boolean() })).max(12),
});
