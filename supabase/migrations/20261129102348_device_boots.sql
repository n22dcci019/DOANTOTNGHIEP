begin;
create table public.device_boots (
  id bigint generated always as identity constraint device_boots_pkey primary key,
  device_id uuid not null constraint device_boots_device_id_fkey references public.devices(id),
  boot_id uuid not null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  end_reason text constraint device_boots_end_reason_check check (end_reason in ('replaced')),
  status text not null constraint device_boots_status_check check (status in ('active','ended')),
  constraint device_boots_device_boot_key unique(device_id,boot_id),
  constraint device_boots_lifecycle_check check (
    (status='active' and ended_at is null and end_reason is null) or
    (status='ended' and ended_at is not null and end_reason is not null))
);
create unique index device_boots_one_active_per_device_idx on public.device_boots(device_id) where status='active';
alter table public.device_boots enable row level security;
revoke all on public.device_boots from public, anon, authenticated;
revoke all on sequence public.device_boots_id_seq from public, anon, authenticated;
grant all on public.device_boots to service_role;
grant usage, select on sequence public.device_boots_id_seq to service_role;
commit;
