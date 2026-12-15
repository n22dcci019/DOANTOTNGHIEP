import pg from 'pg';
import { liveDevice, scheduleDispatch, shortenReminder } from './alert-notifications.js';

const rules = ['temp_high', 'temp_low', 'door_open', 'connection_lost'] as const;
type Rule = typeof rules[number];
type Stamp = string;
type Trip = { id: string; device_id: string; departed_at: Stamp; is_simulated: boolean; device_code: string;
  temp_min: string; temp_max: string; status: string };
const isLive = (trip: Trip) => !trip.is_simulated && trip.device_code === liveDevice && trip.status === 'active';
type State = { rule: Rule; started_at: Stamp | null; last_sample_at: Stamp | null; last_fresh_at: Stamp | null;
  status: 'pending' | 'open' | 'recovering'; last_reading_id: string; config_version_id: string | null };
type Reading = { id: string; measured_at_device: Stamp | null; time_quality: string; temperature_c: string | null;
  out_of_range: boolean; door_open: boolean | null; sensor_status: Record<string, unknown> | null };
type Alert = { id: string; recovered_at: Stamp | null; version: number };
type Config = { id: string | null; target_min: string; target_max: string };
type Log = (record: Record<string, unknown>) => void;
function sensorOk(reading: Reading, key: 'temp' | 'door') {
  const status = reading.sensor_status;
  const value = status?.[key] ?? status?.[key === 'temp' ? 'temperature_c' : 'door_open'];
  return typeof value === 'string' && value.toLowerCase() === 'ok';
}
// pg's Date parser truncates microseconds. Preserve DB timestamps as text and
// compare integer microseconds, including exact 120/300-second boundaries.
function micros(value: Stamp): bigint {
  const match = /^(.*?:\d{2})(?:\.(\d+))?(Z|[+-]\d{2}(?::?\d{2})?)$/.exec(value)!;
  const zone = match[3].length === 3 ? `${match[3]}:00` : match[3];
  return BigInt(Date.parse(match[1].replace(' ','T') + zone)) * 1000n + BigInt((match[2] ?? '').padEnd(6,'0'));
}
function stamp(value: bigint): Stamp {
  return new Date(Number(value / 1000000n) * 1000).toISOString().replace('.000Z',`.${(value % 1000000n).toString().padStart(6,'0')}Z`);
}

export class AlertEngine {
  private timer?: NodeJS.Timeout;
  private running?: Promise<void>;
  private stopping = false;
  constructor(private readonly pool: pg.Pool, private readonly log: Log = record => console.log(JSON.stringify(record))) {}

  start() {
    if (this.timer || this.stopping) return;
    const run = () => {
      if (this.running || this.stopping) return;
      this.running = this.tick().catch((error: unknown) => this.log({ event: 'alert_engine_tick_failed',
        code: typeof error === 'object' && error !== null && 'code' in error ? error.code : 'unknown' }))
        .finally(() => { this.running = undefined; });
    };
    run(); this.timer = setInterval(run, 15000);
  }
  async stop() { this.stopping = true; clearInterval(this.timer); await this.running; }

  private async record(db: pg.PoolClient, alert: Alert, event: 'opened' | 'recurred' | 'recovered', at: Stamp) {
    await db.query(`insert into public.alert_events(alert_id,event_type,actor_id,created_at,payload)
      values($1,$2,null,$3,$4)`, [alert.id,event,at,JSON.stringify({version:alert.version})]);
    await db.query(`insert into public.audit_logs(actor_id,action,entity,entity_id,payload,created_at)
      values(null,$1,'alerts',$2,$3,$4)`, [`alerts.${event}`,alert.id,JSON.stringify({version:alert.version}),at]);
  }

  private async violate(db: pg.PoolClient, trip: Trip, rule: Rule, alert: Alert | undefined, openedAt: Stamp, at: Stamp, critical = false) {
    let episode: Alert;
    if (alert) {
      // Only a new qualified episode can recur. Continuous violation is a no-op.
      episode = (await db.query<Alert>(`update public.alerts set recovered_at=null,version=version+1
        where id=$1 returning id,recovered_at::text,version`, [alert.id])).rows[0];
    } else {
      episode = (await db.query<Alert>(`insert into public.alerts(trip_id,device_id,type,status,opened_at,version)
        values($1,$2,$3,'open',$4,1) returning id,recovered_at::text,version`, [trip.id,trip.device_id,rule,openedAt])).rows[0];
    }
    await this.record(db,episode,alert ? 'recurred' : 'opened',at);
    if (isLive(trip)) {
      await scheduleDispatch(db, { alert_id: episode.id, version: episode.version, rule, critical });
    }
    return episode;
  }

  private async recover(db: pg.PoolClient, alert: Alert, at: Stamp) {
    const changed = (await db.query<Alert>(`update public.alerts set recovered_at=$2,version=version+1
      where id=$1 returning id,recovered_at::text,version`, [alert.id,at])).rows[0];
    await this.record(db,changed,'recovered',at);
    return changed;
  }

  private reset(state: State) {
    state.started_at = null;
    state.status = 'pending';
  }

  private async evaluate(db: pg.PoolClient, trip: Trip, state: State, rows: Reading[], config: Config | undefined, now: Stamp, latest: Stamp | null) {
    let alert = (await db.query<Alert>(`select id,recovered_at::text,version from public.alerts
      where trip_id=$1 and type=$2 and status <> 'resolved' for update`, [trip.id,state.rule])).rows[0];
    // Admin may have resolved the previous alert since the last scan.
    if (!alert && state.status !== 'pending') this.reset(state);
    if (state.rule.startsWith('temp_') && state.config_version_id !== (config?.id ?? null)) this.reset(state);
    state.config_version_id = state.rule.startsWith('temp_') ? config?.id ?? null : null;
    for (const row of rows) {
      if (BigInt(row.id) <= BigInt(state.last_reading_id)) continue;
      state.last_reading_id = row.id;
      if (state.rule === 'connection_lost') continue;
      const at = row.measured_at_device;
      if (row.time_quality !== 'good' || at === null) { this.reset(state); continue; }
      // A late live sample must not rewind the already-consumed timeline.
      if (state.last_sample_at && micros(at) < micros(state.last_sample_at)) continue;
      const gap = state.last_sample_at ? micros(at) - micros(state.last_sample_at) : 0n;
      if (gap > (trip.is_simulated ? 60000000n : 30000000n) || gap > 300000000n) this.reset(state);
      state.last_sample_at = at;
      const temperature = row.temperature_c === null ? NaN : Number(row.temperature_c);
      // The legacy -30..10°C flag also marks valid warm cargo samples.
      const validTemperature = isLive(trip) || temperature > 10
        ? temperature >= -55 && temperature <= 125 && temperature !== 85
        : !row.out_of_range;
      const valid = state.rule === 'door_open' ? sensorOk(row,'door') && row.door_open !== null
        : Boolean(config) && sensorOk(row,'temp') && Number.isFinite(temperature) && validTemperature;
      if (!valid) { this.reset(state); continue; }
      const bad = state.rule === 'door_open' ? row.door_open === true
        : state.rule === 'temp_high' ? temperature > Number(config!.target_max) : temperature < Number(config!.target_min);
      const safe = state.rule === 'door_open' ? row.door_open === false
        : temperature >= Number(config!.target_min) + 0.5 && temperature <= Number(config!.target_max) - 0.5;
      if (bad) {
        const critical = state.rule === 'temp_high' ? temperature >= Number(config!.target_max) + 2
          : state.rule === 'temp_low' && temperature <= Number(config!.target_min) - 2;
        if (alert && alert.recovered_at === null && state.status === 'open') {
          if (critical && isLive(trip)) await shortenReminder(db, alert.id, alert.version);
          continue;
        }
        if (state.status !== 'pending') this.reset(state);
        state.started_at ??= at;
        if (micros(at) - micros(state.started_at) >= 120000000n) {
          alert = await this.violate(db,trip,state.rule,alert,state.started_at,at,critical);
          this.reset(state); state.status = 'open';
        }
      } else if (safe && alert && alert.recovered_at === null) {
        if (state.status !== 'recovering') { state.status = 'recovering'; state.started_at = at; }
        if (micros(at) - micros(state.started_at!) >= 120000000n) {
          alert = await this.recover(db,alert,at); this.reset(state);
        }
      } else this.reset(state);
    }
    // Connectivity is independent of sensor quality, boot and trip attribution.
    // The latest device live sample also covers boot changes with trip_id=null.
    state.last_fresh_at = latest;
    if (state.rule === 'connection_lost') {
      state.last_sample_at = latest;
      const baseline = latest ? micros(latest) : micros(trip.departed_at);
      if (micros(now) - baseline > 300000000n) {
        const start = stamp(baseline + 300000000n);
        if (!alert || alert.recovered_at !== null) await this.violate(db,trip,state.rule,alert,start,now);
        state.started_at = start; state.status = 'open';
      } else {
        if (alert && alert.recovered_at === null && latest && micros(now) - micros(latest) <= 300000000n) {
          await this.recover(db,alert,latest);
        }
        this.reset(state);
      }
    }
    await db.query(`update public.alert_engine_state set started_at=$4,last_sample_at=$5,last_fresh_at=$6,status=$7,
      last_reading_id=$8,config_version_id=$9 where trip_id=$1 and device_id=$2 and rule=$3`,
    [trip.id,trip.device_id,state.rule,state.started_at,state.last_sample_at,state.last_fresh_at,state.status,state.last_reading_id,state.config_version_id]);
  }

  async tick() {
    const startedAt = new Date().toISOString();
    const db = await this.pool.connect(); let count = 0;
    try {
      await db.query('begin'); await db.query('set local role service_role'); await db.query("set local timezone='UTC'");
      const trips = (await db.query<Trip>(`select t.id,t.device_id,t.departed_at::text,d.is_simulated,d.device_code,
        d.status,s.temp_min,s.temp_max from public.trips t join public.shipments s on s.id=t.shipment_id
        join public.devices d on d.id=t.device_id where t.status='in_transit' order by t.id
        for no key update of t skip locked`)).rows;
      for (const trip of trips) {
        await db.query(`insert into public.alert_engine_state(trip_id,device_id,rule)
          select $1,$2,unnest($3::text[]) on conflict(trip_id,device_id,rule) do nothing`, [trip.id,trip.device_id,rules]);
        const states = (await db.query<State>(`select rule,started_at::text,last_sample_at::text,last_fresh_at::text,status,last_reading_id,config_version_id
          from public.alert_engine_state where trip_id=$1 and device_id=$2
          order by rule for update`, [trip.id,trip.device_id])).rows;
        const cursor = states.reduce((min,s) => BigInt(s.last_reading_id) < min ? BigInt(s.last_reading_id) : min,BigInt(states[0].last_reading_id));
        const rows = (await db.query<Reading>(`select id,measured_at_device::text,time_quality,temperature_c,out_of_range,door_open,sensor_status
          from public.telemetry_readings where trip_id=$1 and device_id=$2 and is_backfill=false and id>$3 order by id`,
        [trip.id,trip.device_id,cursor.toString()])).rows;
        const config = (await db.query<Config>(`select id,target_min,target_max from public.temperature_config_versions
          where device_id=$2 and trip_id=$1 and status in ('approved','sent','applied')
          order by config_version_no desc limit 1`, [trip.id,trip.device_id])).rows[0]
          ?? (isLive(trip) ? { id: null, target_min: trip.temp_min, target_max: trip.temp_max } : undefined);
        const clock = (await db.query<{ now: Stamp; fresh: Stamp | null }>(`select clock_timestamp()::text now,
          (select max(measured_at_device)::text from public.telemetry_readings where device_id=$1 and is_backfill=false
            and time_quality='good' and measured_at_device is not null) fresh`, [trip.device_id])).rows[0];
        for (const state of states) await this.evaluate(db,trip,state,rows,config,clock.now,clock.fresh);
        count++;
      }
      await db.query('commit');
      this.log({ event:'alert_engine_tick',trips:count,started_at:startedAt });
    } catch (error) { await db.query('rollback'); throw error; }
    finally { db.release(); }
  }
}
