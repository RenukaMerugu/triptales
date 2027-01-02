begin;

do $$
begin
  if not exists (select 1 from storage.buckets where id = 'trip-photos' and not public) then
    raise exception 'The trip-photos bucket must exist and be private before enabling sharing.';
  end if;
  if to_regprocedure('storage.allow_only_operation(text)') is null then
    raise exception 'This Supabase project needs the storage.allow_only_operation(text) helper before enabling sharing.';
  end if;
end
$$;

alter table public.trips add column is_public boolean not null default false;

grant select (id, title, destination, description, start_date, end_date, created_at, is_public)
  on public.trips to anon;
grant select on public.memories, public.trip_maps to anon;

create policy "Anyone can view public trips"
  on public.trips for select to anon, authenticated
  using (is_public);

create policy "Anyone can view memories of public trips"
  on public.memories for select to anon, authenticated
  using (exists (
    select 1 from public.trips
    where trips.id = memories.trip_id and trips.is_public
  ));

create policy "Anyone can view maps of public trips"
  on public.trip_maps for select to anon, authenticated
  using (exists (
    select 1 from public.trips
    where trips.id = trip_maps.trip_id and trips.is_public
  ));

create policy "Anyone can download photos of public trips"
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'trip-photos'
    and storage.allow_only_operation('object.get_authenticated')
    and exists (
      select 1 from public.memories
      join public.trips on trips.id = memories.trip_id
      where memories.image_path = objects.name and trips.is_public
    )
  );

commit;
