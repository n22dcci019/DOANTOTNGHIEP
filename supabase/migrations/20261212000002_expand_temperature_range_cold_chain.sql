begin;

alter table public.shipments
  drop constraint if exists shipments_check,
  drop constraint if exists shipments_temp_bounds_check,
  add constraint shipments_temp_bounds_check
    check (-25 <= temp_min and temp_min < temp_max and temp_max <= 25);

alter table public.temperature_config_versions
  drop constraint if exists temperature_config_versions_range_minimum_width_2_check,
  drop constraint if exists temperature_config_versions_range_cold_chain_check,
  add constraint temperature_config_versions_range_cold_chain_check check (
    -25 <= target_min and target_min < target_max and target_max <= 25
    and target_max - target_min >= 2
    and target_min * 2 = trunc(target_min * 2)
    and target_max * 2 = trunc(target_max * 2)
  );

update public.vehicles
set temp_capacity_max = 25
where temp_capacity_min = -25 and temp_capacity_max = -15;

commit;
