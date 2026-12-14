begin;

alter table public.telemetry_readings drop constraint if exists telemetry_readings_manual_deadline;
alter table public.telemetry_readings add constraint telemetry_readings_manual_deadline
  check (control_mode <> 'auto' or manual_expires_at is null);

alter table public.device_latest_state drop constraint if exists device_latest_state_manual_deadline;
alter table public.device_latest_state add constraint device_latest_state_manual_deadline
  check (control_mode <> 'auto' or manual_expires_at is null);

alter table public.device_commands drop constraint if exists device_commands_type_check;
alter table public.device_commands add constraint device_commands_type_check
  check (type in ('set_target_range', 'set_relay_manual', 'set_relay_auto'));

alter table public.device_commands drop constraint if exists device_commands_type_fields;
alter table public.device_commands add constraint device_commands_type_fields check (
  (type = 'set_relay_manual' and state is not null and config_version_id is null)
  or (type = 'set_relay_auto' and state is null and duration_seconds is null and config_version_id is null)
  or (type = 'set_target_range' and config_version_id is not null and state is null and duration_seconds is null)
);

commit;
