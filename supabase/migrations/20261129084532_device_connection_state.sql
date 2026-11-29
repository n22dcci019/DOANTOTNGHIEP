begin;

-- The only migration in step 3.1. No changes to old columns, triggers or RLS.
alter table public.device_latest_state
  add column connection_state text null check (connection_state in ('online', 'offline')),
  add column connection_id uuid null,
  add column connection_boot_id uuid null;

commit;
