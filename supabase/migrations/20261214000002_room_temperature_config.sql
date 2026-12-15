begin;

-- The room test preset reaches 26°C. Product storage limits are separate.
alter table public.temperature_config_versions
  drop constraint if exists temperature_config_versions_range_cold_chain_check,
  add constraint temperature_config_versions_range_cold_chain_check check (
    -25 <= target_min and target_max <= 26
    and target_max - target_min >= 2
    and target_min * 2 = trunc(target_min * 2)
    and target_max * 2 = trunc(target_max * 2)
  );

commit;
