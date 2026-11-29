begin;
alter table public.device_latest_state add column last_session_seq bigint null
  constraint device_latest_state_last_session_seq_check check (last_session_seq is null or last_session_seq >= 0);
commit;
