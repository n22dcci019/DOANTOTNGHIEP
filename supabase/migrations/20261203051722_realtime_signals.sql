-- Approved step 3.8 exception: replace business-row replication with recipient signals.
begin;

create table public.realtime_signals (
  id bigint generated always as identity primary key,
  target_user_id uuid not null references public.profiles(id),
  source_table text not null check (source_table in ('alerts', 'notifications')),
  source_id uuid not null,
  event text not null check (event in ('INSERT', 'UPDATE')),
  created_at timestamptz not null default now()
);
create index realtime_signals_recipient_id_idx on public.realtime_signals(target_user_id, id);
alter table public.realtime_signals enable row level security;
revoke all on public.realtime_signals from public, anon, authenticated, service_role;
revoke all on sequence public.realtime_signals_id_seq from public, anon, authenticated, service_role;
grant select on public.realtime_signals to authenticated;
grant select, insert, update, delete on public.realtime_signals to service_role;
grant usage, select on sequence public.realtime_signals_id_seq to service_role;
create policy realtime_signals_recipient_read on public.realtime_signals for select to authenticated
  using (target_user_id = (select auth.uid()) and exists (
    select 1 from public.account_access a
    where a.user_id = (select auth.uid()) and a.status = 'active'
  ));

create function private.signal_alert_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.realtime_signals(target_user_id, source_table, source_id, event)
  select a.user_id, 'alerts', new.id, tg_op
  from public.account_access a
  join public.roles r on r.id = a.role_id
  where a.status = 'active'
    and exists (
      select 1 from public.role_permissions rp
      join public.permissions p on p.id = rp.permission_id
      where rp.role_id = a.role_id and p.code = 'alerts.read'
    )
    and (r.code = 'admin'
      or (r.code = 'driver' and exists (
        select 1 from public.trips t where t.id = new.trip_id and t.driver_id = a.user_id
      ))
      or (r.code = 'customer' and exists (
        select 1 from public.trips t join public.shipments s on s.id = t.shipment_id
        where t.id = new.trip_id and s.customer_id = a.user_id
      )));
  return new;
end;
$$;
create function private.signal_notification_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.realtime_signals(target_user_id, source_table, source_id, event)
  values (new.user_id, 'notifications', new.id, 'INSERT');
  return new;
end;
$$;
revoke all on function private.signal_alert_change() from public, anon, authenticated;
revoke all on function private.signal_notification_insert() from public, anon, authenticated;
create trigger alerts_realtime_signal after insert or update on public.alerts
  for each row execute function private.signal_alert_change();
create trigger notifications_realtime_signal after insert on public.notifications
  for each row execute function private.signal_notification_insert();

alter publication supabase_realtime drop table public.alerts, public.notifications;
alter publication supabase_realtime add table public.realtime_signals;

commit;
