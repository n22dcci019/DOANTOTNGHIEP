begin;

-- The only new migration for step 3.4. No changes to existing tables or grants.
create table public.alert_engine_state (
  trip_id uuid not null constraint alert_engine_state_trip_fkey references public.trips(id),
  device_id uuid not null constraint alert_engine_state_device_fkey references public.devices(id),
  rule text not null constraint alert_engine_state_rule_check check (rule in ('temp_high','temp_low','door_open','connection_lost')),
  started_at timestamptz,
  last_sample_at timestamptz,
  last_fresh_at timestamptz,
  status text not null default 'pending' constraint alert_engine_state_status_check check (status in ('pending','open','recovering')),
  -- Persist consumption as well as timing: restart/repeated scans must not replay events.
  last_reading_id bigint not null default 0 constraint alert_engine_state_cursor_check check (last_reading_id >= 0),
  config_version_id uuid constraint alert_engine_state_config_fkey references public.temperature_config_versions(id),
  constraint alert_engine_state_trip_device_rule_key unique (trip_id,device_id,rule)
);
alter table public.alert_engine_state enable row level security;
revoke all on public.alert_engine_state from public, anon, authenticated;
grant all on public.alert_engine_state to service_role;

commit;
