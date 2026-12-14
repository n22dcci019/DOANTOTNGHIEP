import { createHash } from 'node:crypto';
import pg from 'pg';
import { haversineDistanceKm } from '../../../libs/geo.js';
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
    if ((await db.query('select 1 from public.telemetry_readings where device_id=$1 and boot_id=$2 and sequence_no=$3',
      [device, data.boot_id, data.sequence_no])).rowCount) throw new Drop('sequence_conflict');
    await db.query(`insert into public.telemetry_readings(${fields.join(',')},out_of_range,received_at)
      values(${fields.map((_, i) => `$${i + 1}`).join(',')},$${fields.length + 1},clock_timestamp())`,
    [...values, data.temperature_c !== null && (data.temperature_c < -30 || data.temperature_c > 10)]);
    await this.latest(db, device, data);
    await this.assignTrip(db, device, data);
    return 'inserted';
  }

  private async assignTrip(db: pg.PoolClient, device: string, data: Telemetry) {
    if (data.measured_at_device === null) return;
    const segments = (await db.query<{ id: string; trip_id: string }>(`select id,trip_id from public.device_sessions
      where device_id=$1 and boot_id=$2 and started_at <= $3::timestamptz
        and (ended_at is null or $3::timestamptz < ended_at) order by id for update`,
    [device, data.boot_id, data.measured_at_device])).rows;
    if (segments.length > 1) {
      this.log({ event: 'overlapping_trip_segments', level: 'warn', device_id: device, boot_id: data.boot_id, message_id: data.message_id });
      return;
    }
    if (segments.length === 1 && segments[0].trip_id !== null) {
      await db.query('update public.telemetry_readings set trip_id=$2,session_id=$3 where message_id=$1 and trip_id is null',
        [data.message_id, segments[0].trip_id, segments[0].id]);
      if (data.gps.fix && data.gps.lat !== null && data.gps.lng !== null && !data.is_backfill) {
        const lastPt = (await db.query<{ lat: number; lng: number }>(
          'select lat, lng from public.trip_gps_points where trip_id=$1 order by recorded_at desc, id desc limit 1',
          [segments[0].trip_id],
        )).rows[0];
        const movedKm = lastPt ? haversineDistanceKm(lastPt.lat, lastPt.lng, data.gps.lat, data.gps.lng) : Infinity;
        if (movedKm >= 0.01) {
          await db.query(
            `insert into public.trip_gps_points(trip_id, device_id, lat, lng, temperature_c, recorded_at)
             values($1, $2, $3, $4, $5, $6::timestamptz)`,
            [segments[0].trip_id, device, data.gps.lat, data.gps.lng, data.temperature_c, data.measured_at_device],
          );
        }
      }
    }
  }

  private async latest(db: pg.PoolClient, device: string, data: Telemetry) {
    // The parent devices row is already locked: it also serializes first-row creation.
    let state = (await db.query('select * from public.device_latest_state where device_id=$1 for update', [device])).rows[0];
    if (!state && data.is_backfill) return;
    if (!state) {
      await db.query('insert into public.device_latest_state(device_id,updated_at) values($1,now())', [device]);
      state = (await db.query('select * from public.device_latest_state where device_id=$1 for update', [device])).rows[0];
    }
    await db.query('update public.device_latest_state set last_received_at=now(),updated_at=now() where device_id=$1', [device]);
    if (data.is_backfill) return;
    const boot = (await db.query('select status from public.device_boots where device_id=$1 and boot_id=$2 for update', [device, data.boot_id])).rows[0];
    if (boot?.status === 'ended') return;
    if (state.active_boot_id !== data.boot_id) {
      if (state.active_boot_id !== null && !(state.connection_state === 'online' && state.last_session_seq !== null && state.connection_boot_id === data.boot_id)) {
        this.log({ event: 'unconfirmed_boot', device_id: device, message_id: data.message_id, boot_id: data.boot_id });
        return;
      }
      await db.query('select id from public.device_boots where device_id=$1 and status=\'active\' for update', [device]);
      const segments = (await db.query<{ id: string; trip_id: string }>(`select id,trip_id from public.device_sessions
        where device_id=$1 and boot_id=$2 and ended_at is null order by id for update`, [device, state.active_boot_id])).rows;
      for (const segment of segments) {
        await db.query(`update public.device_sessions set ended_at=(select received_at from public.telemetry_readings where message_id=$2),
          end_monotonic_ms=(select monotonic_ms from public.telemetry_readings where device_id=$3 and boot_id=$4 order by sequence_no desc limit 1)
          where id=$1`, [segment.id,data.message_id,device,state.active_boot_id]);
        await db.query(`update public.telemetry_readings set trip_id=null,session_id=null
          where device_id=$1 and boot_id=$2 and trip_id=$3 and measured_at_device >=
            (select ended_at from public.device_sessions where id=$4)`, [device,state.active_boot_id,segment.trip_id,segment.id]);
        this.log({ event: 'boot_changed_during_trip', level: 'warn', message: 'boot đổi giữa chuyến',
          device_id: device, trip_id: segment.trip_id, boot_id: data.boot_id, message_id: data.message_id });
      }
      await db.query("update public.device_boots set status='ended',ended_at=now(),end_reason='replaced' where device_id=$1 and status='active'", [device]);
      await db.query("insert into public.device_boots(device_id,boot_id,status) values($1,$2,'active')", [device, data.boot_id]);
    } else if (state.last_sequence_no !== null && BigInt(data.sequence_no) <= BigInt(state.last_sequence_no)) return;
    await db.query(`update public.device_latest_state set active_boot_id=$2,last_sequence_no=$3,
      temperature_c=$4,humidity_pct=$5,door_open=$6,gps_fix=$7,lat=$8,lng=$9,relay_state=$10,control_mode=$11,
      manual_expires_at=$12,config_version_no=$13,
      last_fresh_sample_at=case when $14 then $15::timestamptz else last_fresh_sample_at end where device_id=$1`,
    [device,data.boot_id,data.sequence_no,data.temperature_c,data.humidity_pct,data.door_open,data.gps.fix,data.gps.lat,data.gps.lng,
      data.relay_state,data.control_mode,data.manual_expires_at,data.config_version_no,
      data.time_quality === 'good' && data.measured_at_device !== null,data.measured_at_device]);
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
    const state = (await db.query('select * from public.device_latest_state where device_id=$1 for update', [device])).rows[0];
    if (data.state === 'offline') {
      if (!state || state.connection_id !== data.connection_id) return 'stale_connection_ignored';
      await db.query("update public.device_latest_state set connection_state='offline',updated_at=now() where device_id=$1", [device]);
    } else {
      if (state?.last_session_seq !== null && state?.last_session_seq !== undefined && BigInt(data.session_seq!) <= BigInt(state.last_session_seq)) return 'stale_connection_ignored';
      await db.query(`insert into public.device_latest_state(device_id,updated_at,connection_state,connection_id,connection_boot_id,last_session_seq)
        values($1,now(),'online',$2,$3,$4) on conflict(device_id) do update set updated_at=now(),connection_state='online',
        connection_id=excluded.connection_id,connection_boot_id=excluded.connection_boot_id,last_session_seq=excluded.last_session_seq`,
      [device,data.connection_id,data.connection_boot_id,data.session_seq]);
    }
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
