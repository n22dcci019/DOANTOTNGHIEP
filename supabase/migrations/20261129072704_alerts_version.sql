begin;

-- The only migration in step 2.8. No triggers or permission changes.
alter table public.alerts
  add column version integer not null default 1 check (version >= 1);

commit;
