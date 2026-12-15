import { z } from 'zod';
import { networkSnapshot } from '../../../libs/network.js';

const uuid = z.uuid().transform(value => value.toLowerCase());
const timestamp = z.iso.datetime({ offset: true });
const integer = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const envelope = { schema_version: z.literal(1), device_code: z.string().regex(/^[A-Za-z0-9_-]+$/) };

export const telemetrySchema = z.object({
  ...envelope, message_id: uuid, boot_id: uuid, sequence_no: integer, monotonic_ms: integer,
  measured_at_device: timestamp.nullable(), time_source: z.enum(['gps', 'ntp', 'unknown']),
  time_quality: z.enum(['good', 'unknown']), is_backfill: z.boolean(),
  config_version_no: z.number().int().min(1).max(2147483647).nullable(),
  temperature_c: z.number().nullable(), humidity_pct: z.number().nullable(), door_open: z.boolean().nullable(),
  relay_state: z.enum(['on', 'off']).nullable(), control_mode: z.enum(['auto', 'manual']).nullable(),
  manual_expires_at: timestamp.nullable(),
  gps: z.object({ fix: z.boolean(), lat: z.number().min(-90).max(90).nullable(), lng: z.number().min(-180).max(180).nullable() }).strict(),
  sensor_status: z.record(z.string(), z.unknown()).nullable(),
}).strict().superRefine((value, ctx) => {
  const invalid = (path: string) => ctx.addIssue({ code: 'custom', path: [path], message: 'Inconsistent fields' });
  if (value.time_source === 'unknown' && value.time_quality !== 'unknown') invalid('time_quality');
  if (value.time_source !== 'unknown' && value.measured_at_device === null) invalid('measured_at_device');
  if (value.control_mode === 'auto' && value.manual_expires_at !== null) invalid('manual_expires_at');
  if (value.gps.fix && (value.gps.lat === null || value.gps.lng === null)) invalid('gps');
}).transform(value => ({ ...value, measured_at_device: value.time_source === 'unknown' ? null : value.measured_at_device }));

export const eventSchema = z.object({
  ...envelope, event_id: uuid.optional(), message_id: uuid.optional(), type: z.string().regex(/\S/u),
  measured_at: timestamp.nullable().default(null), payload: z.record(z.string(), z.unknown()),
}).strict().refine(value => value.event_id !== undefined || value.message_id !== undefined, { message: 'Event ID required' })
  .refine(value => value.type !== 'network_status' || networkSnapshot.safeParse(value.payload).success,
    { message: 'Invalid network report' });

export const commandAckSchema = z.object({
  ...envelope, ack_id: uuid, command_id: uuid, result: z.enum(['applied', 'rejected', 'failed']),
  reason: z.string().regex(/\S/u).nullable().default(null), retry_after_seconds: integer.nullable().default(null),
}).strict().refine(value => value.result !== 'rejected' || value.reason !== null, { message: 'Rejection reason required' });

export const statusSchema = z.object({ ...envelope, boot_id: uuid, connection_id: uuid,
  connection_boot_id: uuid, session_seq: integer.optional(), state: z.enum(['online', 'offline']) }).strict()
  .refine(value => value.state !== 'online' || value.session_seq !== undefined, { path: ['session_seq'], message: 'Online requires session_seq' });

export type Telemetry = z.infer<typeof telemetrySchema>;
export type DeviceEvent = z.infer<typeof eventSchema>;
export type CommandAck = z.infer<typeof commandAckSchema>;
export type Status = z.infer<typeof statusSchema>;
export type SyncAck = { schema_version: 1; device_code: string; kind: 'telemetry' | 'event' | 'command_ack'; message_id: string };
