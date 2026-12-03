-- Approved step 3.6 exception: only the admin evaluation capability.
begin;

insert into public.permissions(code)
values ('trips.evaluate')
on conflict (code) do nothing;

insert into public.role_permissions(role_id, permission_id)
select r.id, p.id
from public.roles r cross join public.permissions p
where r.code = 'admin' and p.code = 'trips.evaluate'
on conflict (role_id, permission_id) do nothing;

commit;
