begin;

create or replace function public.handle_new_auth_user() returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  signup_role_id uuid;
  signup_status text := 'active';
begin
  if new.raw_app_meta_data->>'coldtrack_seed' is not null then
    return new;
  end if;

  -- Only the Auth Admin API can set trusted app metadata.
  select id into signup_role_id from public.roles
  where code = new.raw_app_meta_data->>'coldtrack_role' and code <> 'customer';

  if signup_role_id is null then
    if new.raw_user_meta_data->>'coldtrack_app' = 'driver' then
      select id into signup_role_id from public.roles where code = 'driver';
      signup_status := 'pending';
    else
      select id into signup_role_id from public.roles where code = 'customer';
    end if;
  end if;

  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email, '@', 1)),
    new.email
  )
  on conflict do nothing;

  insert into public.account_access (user_id, role_id, status, activated_at)
  values (new.id, signup_role_id, signup_status, case when signup_status = 'active' then now() else null end)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

-- The existing AFTER INSERT trigger keeps calling this replaced function.
revoke all on function public.handle_new_auth_user() from public, anon, authenticated;

commit;
