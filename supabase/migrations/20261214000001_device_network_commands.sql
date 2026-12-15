-- Network changes may need to rejoin the previous AP or re-register on LTE.
alter table public.device_commands
  drop constraint device_commands_type_check,
  drop constraint device_commands_type_fields,
  drop constraint device_commands_expiry,
  add constraint device_commands_type_check check (type in (
    'set_target_range', 'set_relay_manual', 'set_relay_auto',
    'scan_wifi', 'get_network_status', 'set_wifi', 'set_network_mode'
  )),
  add constraint device_commands_type_fields check (
    (type = 'set_relay_manual' and state is not null and config_version_id is null)
    or (type = 'set_relay_auto' and state is null and duration_seconds is null and config_version_id is null)
    or (type = 'set_target_range' and config_version_id is not null and state is null and duration_seconds is null)
    or (type in ('scan_wifi','get_network_status','set_wifi','set_network_mode')
      and trip_id is null and config_version_id is null and state is null and duration_seconds is null
      and jsonb_typeof(payload->'box') is not distinct from 'string'
      and not (payload ?| array['password','ssid','pass']))
  ),
  add constraint device_commands_expiry check (
    expires_at = issued_at + case when type in ('set_wifi','set_network_mode')
      then interval '120 seconds' else interval '30 seconds' end
  );

create index device_events_network_idx on public.device_events (device_id, received_at desc)
  where type = 'network_status';
