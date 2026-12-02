// Both entry points hold the trip row lock and use their existing transaction.
export type EvaluationQuery = <R>(text: string, values: unknown[]) => Promise<{ rows: R[] }>;

type Metrics = { duration: number; covered: number; rollups: number; samples: number;
  gap: number; final: boolean; config: boolean; violations: string[] };

export async function evaluateLockedTrip(query: EvaluationQuery, id: string, previousResult: string | null, actor: string | null) {
  // Raw timestamp membership preserves the trip's [departure, completion) bounds.
  // Floor each endpoint before calculating duration, gaps and the final window.
  const { rows: [m] } = await query<Metrics>(`with trip as (
    select *,floor(extract(epoch from departed_at))::bigint s,
      floor(extract(epoch from completed_at))::bigint e from public.trips where id=$1
  ), samples as (
    select floor(extract(epoch from r.measured_at_device))::bigint at
    from public.telemetry_readings r join trip t on r.trip_id=t.id and r.device_id=t.device_id
    where r.time_quality='good' and r.measured_at_device>=t.departed_at and r.measured_at_device<t.completed_at
  ), points as (
    select s at from trip union all select at from samples union all select e from trip
  ), gaps as (select at-lag(at) over(order by at) gap from points), coverage as (
    select count(*)::int n,coalesce(sum(r.covered_seconds),0)::int covered
    from public.telemetry_rollups_minute r join trip t on r.trip_id=t.id and r.device_id=t.device_id
  ) select coalesce((t.e-t.s)::int,0) duration,c.covered,c.n rollups,
    (select count(*)::int from samples) samples,
    coalesce((select max(gap)::int from gaps),0) gap,
    exists(select 1 from samples where at>=t.e-60) final,
    exists(select 1 from public.temperature_config_versions v where v.trip_id=t.id
      and v.status in ('approved','sent','applied')) config,
    array(select distinct a.type from public.alerts a where a.trip_id=t.id
      and a.type in ('temp_high','temp_low','door_open') order by a.type) violations
  from trip t cross join coverage c`, [id]);
  const percent = m.duration > 0 ? m.covered * 100 / m.duration : 0;
  let result = 'pending_evaluation'; let reason = 'insufficient_data';
  if (m.violations.length || previousResult === 'fail') { result = 'fail'; reason = 'violation'; }
  else if (m.rollups && m.samples && m.duration > 0) {
    if (m.gap > 300) reason = 'gap_exceeded';
    else if (percent < 95) reason = 'coverage_low';
    else if (!m.final) reason = 'no_final_sample';
    else { result = 'pass'; reason = 'coverage_ok'; }
  }
  const details = { coverage_percent: percent, covered_seconds: m.covered, window_seconds: m.duration,
    duration_seconds: m.duration, covered_total: m.covered, largest_gap_seconds: m.gap,
    has_final_fresh_sample: m.final, config_present: m.config,
    alert_types_considered: ['temp_high', 'temp_low', 'door_open'], reason };
  const { rows: [updated] } = await query<Record<string, unknown>>(`update public.trips set result=$2,
    evaluation_version=coalesce(evaluation_version,0)+1,evaluation_details=$3::jsonb,updated_at=now()
    where id=$1 returning *`, [id, result, JSON.stringify(details)]);
  await query(`insert into public.audit_logs(action,entity,entity_id,actor_id,payload,created_at)
    values('trips.evaluate','trips',$1,$2,$3::jsonb,now())`, [id, actor, JSON.stringify({
    previous_result: previousResult, result, evaluation_version: updated.evaluation_version, evaluation_details: details,
  })]);
  return updated;
}
