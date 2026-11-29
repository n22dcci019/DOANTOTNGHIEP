import { createHash } from 'node:crypto';
import pg from 'pg';
import { commandAckSchema, eventSchema, statusSchema, telemetrySchema, type CommandAck, type DeviceEvent, type Status, type SyncAck, type Telemetry } from './schemas.js';

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record).sort().map(key => `${JSON.stringify(key)}:${canonical(record[key])}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}
const hash = (value: unknown) => createHash('sha256').update(canonical(value)).digest('hex');
class Drop extends Error { constructor(readonly reason: string) { super(reason); } }
type Log = (record: Record<string, unknown>) => void;

export class Ingest {
  constructor(private readonly pool: pg.Pool, private readonly log: Log = record => console.log(JSON.stringify(record))) {}

  private async telemetry(db: pg.PoolClient, device: string, data: Telemetry) {
    const flat = { message_id: data.message_id, device_id: device, boot_id: data.boot_id,
      sequence_no: data.sequence_no, monotonic_ms: data.monotonic_ms, measured_at_device: data.measured_at_device,
      time_source: data.time_source, time_quality: data.time_quality, is_backfill: data.is_backfill,
      temperature_c: data.temperature_c, humidity_pct: data.humidity_pct, door_open: data.door_open,
      config_version_no: data.config_version_no, relay_state: data.relay_state, control_mode: data.control_mode,
      manual_expires_at: data.manual_expires_at, gps_fix: data.gps.fix, lat: data.gps.lat, lng: data.gps.lng, sensor_status: data.sensor_status };
    // PostgreSQL applies exactly the same numeric/timestamp/UUID normalization
    // to incoming and stored data. Preserve microseconds; omit only server and
    // derived columns so later trip/session assignment cannot break dedup.
    const projected = `- array['id','received_at','trip_id','session_id','out_of_range']::text[]`;
    const expected = (await db.query<{ content: unknown }>(`select to_jsonb(r) ${projected} as content
      from jsonb_populate_record(null::public.telemetry_readings,$1::jsonb) r`, [JSON.stringify(flat)])).rows[0].content;
    const existing = (await db.query<{ content: unknown }>(`select to_jsonb(t) ${projected} as content
      from public.telemetry_readings t where message_id=$1`, [data.message_id])).rows[0];
    if (existing) {
      if (hash(existing.content) !== hash(expected)) throw new Drop('dedup_conflict');
      return 'duplicate';
    }
    const fields = Object.keys(flat); const values = Object.values(flat);
    await db.query(`insert into public.telemetry_readings(${fields.join(',')},out_of_range,received_at)
      values(${fields.map((_, i) => `$${i + 1}`).join(',')},$${fields.length + 1},clock_timestamp())`,
    [...values, data.temperature_c !== null && (data.temperature_c < -30 || data.temperature_c > 10)]);
    return 'inserted';
  }

  private async event(db: pg.PoolClient, device: string, data: DeviceEvent) {
    const id = data.event_id ?? data.message_id!;
    const old = (await db.query<{ device_id: string; payload: unknown }>('select device_id,payload from public.device_events where event_id=$1', [id])).rows[0];
    if (old) {
      if (old.device_id !== device || hash(old.payload) !== hash(data)) throw new Drop('dedup_conflict');
      return 'duplicate';
    }
    await db.query(`insert into public.device_events(event_id,device_id,type,measured_at,received_at,payload)
      values($1,$2,$3,$4,clock_timestamp(),$5)`, [id, device, data.type, data.measured_at, JSON.stringify(data)]);
    return 'inserted';
  }

  private async ack(db: pg.PoolClient, device: string, data: CommandAck) {
    const command = (await db.query<{ id: string; status: string; config_version_id: string | null }>(
      'select id,status,config_version_id from public.device_commands where command_id=$1 and device_id=$2 for update', [data.command_id, device])).rows[0];
    if (!command) throw new Drop('unknown_or_foreign_command');
    const old = (await db.query<{ payload: unknown }>('select payload from public.device_command_acks where device_id=$1 and ack_id=$2', [device, data.ack_id])).rows[0];
    if (old) {
      if (hash(old.payload) !== hash(data)) throw new Drop('dedup_conflict');
      return 'duplicate';
    }
    await db.query(`insert into public.device_command_acks(ack_id,command_id,device_id,result,reason,retry_after_seconds,received_at,payload)
      values($1,$2,$3,$4,$5,$6,clock_timestamp(),$7)`, [data.ack_id, command.id, device, data.result, data.reason, data.retry_after_seconds, JSON.stringify(data)]);
    // Only sent and still within its immutable deadline can change state.
    // Late ACKs (including expired sent awaiting the publisher sweep) are history.
    const transitioned = await db.query(`update public.device_commands set status=$2,failure_reason=$3,updated_at=clock_timestamp()
      where id=$1 and status='sent' and expires_at>=clock_timestamp() returning id`, [command.id,
    data.result === 'applied' ? 'acked_applied' : data.result === 'rejected' ? 'acked_rejected' : 'failed', data.result === 'failed' ? 'device_failed' : null]);
    if (transitioned.rowCount && command.config_version_id) {
      await db.query(`update public.temperature_config_versions set status=$2,applied_at=case when $2='applied' then clock_timestamp() else applied_at end,
        failure_reason=$3,updated_at=clock_timestamp() where id=$1 and status in ('approved','sent')`, [command.config_version_id,
      data.result === 'applied' ? 'applied' : 'failed', data.result === 'applied' ? null : data.reason ?? 'device_failed']);
    }
    // No writes to trips/manual_off_issued_seconds for any ACK result.
    return 'inserted';
  }

  private async status(db: pg.PoolClient, device: string, data: Status) {
    await db.query(`insert into public.device_latest_state(device_id,last_received_at,updated_at,connection_state,connection_id,connection_boot_id)
      values($1,clock_timestamp(),clock_timestamp(),$2,$3,$4) on conflict(device_id) do update set
      last_received_at=excluded.last_received_at,updated_at=excluded.updated_at,connection_state=excluded.connection_state,
      connection_id=excluded.connection_id,connection_boot_id=excluded.connection_boot_id`, [device, data.state, data.connection_id, data.boot_id]);
    return 'status_updated';
  }

  async accept(topic: string, bytes: Buffer, retained = false): Promise<SyncAck | undefined> {
    const match = /^devices\/([^/]+)\/(telemetry|events|status|command-acks)$/.exec(topic);
    if (!match) { this.log({ event: 'dropped', topic, reason: 'unexpected_topic' }); return; }
    const [, code, suffix] = match;
    let raw: unknown;
    try { raw = JSON.parse(bytes.toString('utf8')); }
    catch { this.log({ event: 'dropped', topic, device_code: code, reason: 'invalid_json' }); return; }
    const schema = suffix === 'telemetry' ? telemetrySchema : suffix === 'events' ? eventSchema : suffix === 'status' ? statusSchema : commandAckSchema;
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      this.log({ event: 'dropped', topic, device_code: code, reason: 'invalid_schema',
        fields: parsed.error.issues.map(issue => issue.path.join('.')) }); return;
    }
    const data = parsed.data;
    const kind = suffix === 'telemetry' ? 'telemetry' : suffix === 'events' ? 'event' : 'command_ack';
    const id = suffix === 'telemetry' ? (data as Telemetry).message_id : suffix === 'events' ? (data as DeviceEvent).event_id ?? (data as DeviceEvent).message_id : suffix === 'command-acks' ? (data as CommandAck).ack_id : undefined;
    const meta = { topic, device_code: code, message_id: id, kind: suffix === 'status' ? 'status' : kind };
    if (data.device_code !== code || (retained && suffix !== 'status')) {
      this.log({ ...meta, event: 'dropped', reason: data.device_code !== code ? 'topic_payload_mismatch' : 'invalid_retained' }); return;
    }
    let db: pg.PoolClient | undefined;
    try {
      db = await this.pool.connect();
      await db.query('begin'); await db.query('set local role service_role'); await db.query("set local timezone='UTC'");
      // Global IDs for telemetry/events, device-scoped ACK IDs. Locks survive
      // until commit, preventing two processes from racing their dedup check.
      await db.query('select pg_advisory_xact_lock(hashtextextended($1,0))', [`ingest:${suffix}:${suffix === 'command-acks' ? code + ':' : ''}${id ?? code}`]);
      const device = (await db.query<{ id: string }>('select id from public.devices where device_code=$1 for update', [code])).rows[0];
      if (!device) throw new Drop('unknown_device');
      const result = suffix === 'telemetry' ? await this.telemetry(db, device.id, data as Telemetry)
        : suffix === 'events' ? await this.event(db, device.id, data as DeviceEvent)
          : suffix === 'command-acks' ? await this.ack(db, device.id, data as CommandAck) : await this.status(db, device.id, data as Status);
      await db.query('commit');
      this.log({ ...meta, event: 'committed', result });
      // Caller can only receive a sync-ack after COMMIT has completed.
      return suffix === 'status' ? undefined : { schema_version: 1, device_code: code, kind, message_id: id! };
    } catch (error) {
      if (db) await db.query('rollback').catch(() => undefined);
      this.log({ ...meta, event: error instanceof Drop ? error.reason : 'transaction_failed' });
      return undefined;
    } finally { db?.release(); }
  }
}
