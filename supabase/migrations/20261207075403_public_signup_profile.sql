begin;

-- Auth admin.createUser also fires this trigger. The existing invitation accept
-- flow inserts these rows itself and must be coordinated before applying this migration.
create function public.handle_new_auth_user() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  -- Demo seed owns its profile/access provisioning.
  if new.raw_app_meta_data->>'coldtrack_seed' is not null then
    return new;
  end if;

  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email, '@', 1)),
    new.email
  )
  on conflict do nothing;

  -- Never take the role or activation status from user-editable metadata.
  insert into public.account_access (user_id, role_id, status, activated_at)
  values (new.id, (select id from public.roles where code = 'customer'), 'active', now())
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_auth_user() from public, anon, authenticated;

create trigger auth_user_public_signup_profile
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

commit;
