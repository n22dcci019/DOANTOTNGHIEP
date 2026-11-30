import pg from 'pg';

// Recompute a trip from one PostgreSQL statement snapshot. All boundaries are
// floored BEFORE comparisons/differences, including configuration transitions.
const recompute = `with
  trip as (
    select t.id,t.device_id,
      floor(extract(epoch from t.departed_at))::bigint s,
      least(floor(extract(epoch from coalesce(t.completed_at,now())))::bigint,
        floor(extract(epoch from date_trunc('minute',now())))::bigint) e,
      case when d.is_simulated then 30 else 15 end period
    from public.trips t join public.devices d on d.id=t.device_id
    where t.id=$1 and t.status in ('in_transit','completed') and t.departed_at is not null
  ), configs as (
    select c.id,c.config_version_no,floor(extract(epoch from c.issued_at))::bigint issued
    from public.temperature_config_versions c join trip t on c.trip_id=t.id and c.device_id=t.device_id
    where c.status in ('approved','sent','applied')
  ), minutes as (
    select m bucket,greatest(m,t.s) s,least(m+60,t.e) e
    from trip t cross join lateral generate_series((t.s/60)*60,((t.e-1)/60)*60,60::bigint) m
    where t.e>t.s
  ), boundaries as (
    select bucket,s point from minutes union select bucket,e from minutes
    union select m.bucket,c.issued from minutes m join configs c on c.issued>m.s and c.issued<m.e
  ), parts as (
    select bucket,point s,lead(point) over(partition by bucket order by point) e from boundaries
  ), segments as (
    select p.*,c.id config_version_id from parts p
    left join lateral (select id from configs where issued<=p.s order by config_version_no desc limit 1) c on true
    where p.e>p.s
  ), windows as (
    select bucket,config_version_id,sum(e-s)::int window_seconds from segments group by bucket,config_version_id
  ), timeline as (
    -- Include ALL timed samples for t_next, even faulty/backfill/unassigned
    -- samples. Only a valid source may contribute a coverage interval.
    select r.*,floor(extract(epoch from measured_at_device))::bigint at
    from public.telemetry_readings r join trip t on r.device_id=t.device_id
    where measured_at_device is not null
      and measured_at_device>=to_timestamp(t.s-30) and measured_at_device<to_timestamp(t.e)
  ), ordered as (
    select r.*,lead(at) over(partition by device_id,boot_id order by at,sequence_no,id) next_at from timeline r
  ), sources as (
    select r.*,least(r.at+t.period,coalesce(r.next_at,r.at+t.period),t.e) until,
      (r.time_quality='good' and not r.is_backfill
        and jsonb_typeof(r.sensor_status->'temp')='string' and lower(r.sensor_status->>'temp')='ok') thermal_ok,
      (r.time_quality='good' and not r.is_backfill and r.door_open is true
        and jsonb_typeof(r.sensor_status->'door')='string' and lower(r.sensor_status->>'door')='ok') door_ok
    from ordered r join trip t on r.trip_id=t.id
  ), stats as (
    select g.bucket,g.config_version_id,count(r.id)::int sample_count,
      count(r.id) filter(where r.thermal_ok)::int valid_sample_count,
      min(r.temperature_c) filter(where r.thermal_ok) temp_min,
      max(r.temperature_c) filter(where r.thermal_ok) temp_max,
      avg(r.temperature_c) filter(where r.thermal_ok) temp_avg,
      avg(r.humidity_pct) filter(where r.thermal_ok) humidity_avg
    from segments g left join sources r on r.at>=g.s and r.at<g.e
    group by g.bucket,g.config_version_id
  ), intersections as (
    select g.bucket,g.config_version_id,greatest(r.at,g.s) s,least(r.until,g.e) e,r.thermal_ok,r.door_ok
    from segments g join sources r on r.at<g.e and r.until>g.s
  ), unions as (
    select bucket,config_version_id,
      range_agg(int8range(s,e,'[)')) filter(where thermal_ok and e>s) thermal,
      range_agg(int8range(s,e,'[)')) filter(where door_ok and e>s) doors
    from intersections group by bucket,config_version_id
  ), result as materialized (
    select t.device_id,t.id trip_id,w.config_version_id,to_timestamp(w.bucket) minute_utc,w.window_seconds,
      coalesce((select sum(upper(r)-lower(r))::int from unnest(u.thermal) r),0) covered_seconds,
      coalesce((select sum(upper(r)-lower(r))::int from unnest(u.doors) r),0) door_open_seconds,
      a.sample_count,a.valid_sample_count,a.temp_min,a.temp_max,a.temp_avg,a.humidity_avg
    from windows w cross join trip t join stats a on a.bucket=w.bucket and a.config_version_id is not distinct from w.config_version_id
    left join unions u on u.bucket=w.bucket and u.config_version_id is not distinct from w.config_version_id
  ), obsolete as (
    -- A late configuration can replace a null/old-config key. Remove only stale
    -- rollup keys, never raw telemetry, in the same transaction as the upsert.
    delete from public.telemetry_rollups_minute old where old.trip_id=$1 and not exists (
      select 1 from result r where r.device_id=old.device_id and r.minute_utc=old.minute_utc
        and r.config_version_id is not distinct from old.config_version_id)
    returning old.id
  )
  insert into public.telemetry_rollups_minute(device_id,trip_id,config_version_id,minute_utc,window_seconds,
    covered_seconds,missing_seconds,door_open_seconds,sample_count,valid_sample_count,temp_min,temp_max,temp_avg,humidity_avg)
  select device_id,trip_id,config_version_id,minute_utc,window_seconds,covered_seconds,window_seconds-covered_seconds,
    door_open_seconds,sample_count,valid_sample_count,temp_min,temp_max,temp_avg,humidity_avg from result
  on conflict(device_id,trip_id,config_version_id,minute_utc) do update set
    window_seconds=excluded.window_seconds,covered_seconds=excluded.covered_seconds,missing_seconds=excluded.missing_seconds,
    door_open_seconds=excluded.door_open_seconds,sample_count=excluded.sample_count,valid_sample_count=excluded.valid_sample_count,
    temp_min=excluded.temp_min,temp_max=excluded.temp_max,temp_avg=excluded.temp_avg,humidity_avg=excluded.humidity_avg
  where (telemetry_rollups_minute.window_seconds,telemetry_rollups_minute.covered_seconds,telemetry_rollups_minute.missing_seconds,
    telemetry_rollups_minute.door_open_seconds,telemetry_rollups_minute.sample_count,telemetry_rollups_minute.valid_sample_count,
    telemetry_rollups_minute.temp_min,telemetry_rollups_minute.temp_max,telemetry_rollups_minute.temp_avg,telemetry_rollups_minute.humidity_avg)
    is distinct from (excluded.window_seconds,excluded.covered_seconds,excluded.missing_seconds,excluded.door_open_seconds,
      excluded.sample_count,excluded.valid_sample_count,excluded.temp_min,excluded.temp_max,excluded.temp_avg,excluded.humidity_avg)`;

export class Rollup {
  private timer?: NodeJS.Timeout;
  private running?: Promise<void>;
  private stopping = false;
  constructor(private readonly pool: pg.Pool,
    private readonly log: (record: Record<string,unknown>) => void = record => console.log(JSON.stringify(record))) {}

  start() {
    if (this.timer || this.stopping) return;
    const run = () => {
      if (this.running || this.stopping) return;
      this.running = this.tick().catch((error: unknown) => this.log({event:'rollup_tick_failed',
        code:typeof error==='object' && error!==null && 'code' in error ? error.code : 'unknown'}))
        .finally(() => { this.running=undefined; });
    };
    run(); this.timer=setInterval(run,60000);
  }
  async stop() { this.stopping=true;clearInterval(this.timer);await this.running; }

  async tick() {
    const startedAt=new Date().toISOString();const db=await this.pool.connect();let count=0;
    try {
      await db.query('begin');await db.query('set local role service_role');await db.query("set local timezone='UTC'");
      // Compatible with alert engine's NO KEY UPDATE; block API FOR UPDATE
      // lifecycle changes. Advisory locks serialize only competing rollups.
      const trips=(await db.query<{id:string}>(`select id from public.trips where status in ('in_transit','completed')
        and departed_at is not null order by id for key share skip locked`)).rows;
      for(const trip of trips){
        const locked=(await db.query<{locked:boolean}>('select pg_try_advisory_xact_lock(hashtextextended($1,0)) locked',[`rollup:${trip.id}`])).rows[0].locked;
        if(!locked)continue;
        await db.query(recompute,[trip.id]);count++;
      }
      await db.query('commit');this.log({event:'rollup_tick',trips:count,started_at:startedAt});
    }catch(error){await db.query('rollback');throw error;}finally{db.release();}
  }
}
