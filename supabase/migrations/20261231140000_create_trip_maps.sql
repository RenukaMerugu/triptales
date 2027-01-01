begin;

create table public.trip_maps (
  trip_id uuid primary key references public.trips(id) on delete cascade,
  data jsonb not null,
  version integer not null default 1 check (version > 0),
  constraint trip_maps_valid_data check (
    (jsonb_typeof(data) = 'object'
      and jsonb_typeof(data -> 'segments') = 'array'
      and jsonb_typeof(data -> 'stops') = 'array') is true
    and octet_length(data::text) <= 1500000
  )
);

alter table public.trip_maps enable row level security;
revoke all on table public.trip_maps from public, anon, authenticated;
grant select, insert, delete on table public.trip_maps to authenticated;
grant update (data, version) on table public.trip_maps to authenticated;

create policy "Users can view their own trip maps"
  on public.trip_maps for select to authenticated
  using (exists (
    select 1 from public.trips
    where trips.id = trip_maps.trip_id and trips.user_id = (select auth.uid())
  ));

create policy "Users can create their own trip maps"
  on public.trip_maps for insert to authenticated
  with check (exists (
    select 1 from public.trips
    where trips.id = trip_maps.trip_id and trips.user_id = (select auth.uid())
  ));

create policy "Users can update their own trip maps"
  on public.trip_maps for update to authenticated
  using (exists (
    select 1 from public.trips
    where trips.id = trip_maps.trip_id and trips.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.trips
    where trips.id = trip_maps.trip_id and trips.user_id = (select auth.uid())
  ));

create policy "Users can delete their own trip maps"
  on public.trip_maps for delete to authenticated
  using (exists (
    select 1 from public.trips
    where trips.id = trip_maps.trip_id and trips.user_id = (select auth.uid())
  ));

commit;
