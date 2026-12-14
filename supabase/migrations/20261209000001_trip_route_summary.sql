begin;

alter table public.trips
  add column if not exists total_distance_km double precision,
  add column if not exists total_duration_seconds integer,
  add column if not exists route_points_count integer;

create table if not exists public.trip_gps_points (
  id bigserial primary key,
  trip_id uuid not null references public.trips(id) on delete cascade,
  device_id uuid not null references public.devices(id) on delete cascade,
  lat double precision not null,
  lng double precision not null,
  temperature_c numeric,
  recorded_at timestamptz not null default clock_timestamp(),
  created_at timestamptz not null default now()
);

create index if not exists trip_gps_points_trip_recorded_idx
  on public.trip_gps_points (trip_id, recorded_at, id);

alter table public.trip_gps_points enable row level security;

commit;
