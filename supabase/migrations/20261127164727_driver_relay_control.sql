begin;

-- Intentional option B: exactly one capability is added to the driver role.
-- No table grants, client write access or other permissions change here.
insert into public.role_permissions(role_id, permission_id)
select r.id, p.id from public.roles r cross join public.permissions p
where r.code = 'driver' and p.code = 'relay.control';

commit;
