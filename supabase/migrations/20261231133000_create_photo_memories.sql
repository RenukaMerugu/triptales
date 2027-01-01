begin;

create table public.memories (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete restrict,
  image_path text not null unique,
  caption text not null default '' check (char_length(caption) <= 1000),
  location text not null default '' check (char_length(location) <= 160),
  taken_on date,
  created_at timestamptz not null default now()
);

create index memories_trip_created_idx on public.memories (trip_id, created_at desc);
alter table public.memories enable row level security;

revoke all on table public.memories from public, anon, authenticated;
grant select, insert, delete on table public.memories to authenticated;
grant update (caption, location, taken_on) on table public.memories to authenticated;

create policy "Users can view their own memories"
  on public.memories for select to authenticated
  using (exists (
    select 1 from public.trips
    where trips.id = memories.trip_id and trips.user_id = (select auth.uid())
  ));

create policy "Users can create their own memories"
  on public.memories for insert to authenticated
  with check (
    image_path = (select auth.uid())::text || '/' || trip_id::text || '/' || id::text
    and exists (
      select 1 from public.trips
      where trips.id = memories.trip_id and trips.user_id = (select auth.uid())
    )
  );

create policy "Users can update their own memories"
  on public.memories for update to authenticated
  using (exists (
    select 1 from public.trips
    where trips.id = memories.trip_id and trips.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.trips
    where trips.id = memories.trip_id and trips.user_id = (select auth.uid())
  ));

create policy "Users can delete memories after removing their photos"
  on public.memories for delete to authenticated
  using (
    exists (
      select 1 from public.trips
      where trips.id = memories.trip_id and trips.user_id = (select auth.uid())
    )
    and not exists (
      select 1 from storage.objects
      where objects.bucket_id = 'trip-photos' and objects.name = memories.image_path
    )
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('trip-photos', 'trip-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "Users can upload photos for their memories"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'trip-photos'
    and exists (
      select 1 from public.memories
      join public.trips on trips.id = memories.trip_id
      where memories.image_path = objects.name and trips.user_id = (select auth.uid())
    )
  );

create policy "Users can view their own trip photos"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'trip-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.trips
      where trips.id::text = (storage.foldername(objects.name))[2]
        and trips.user_id = (select auth.uid())
    )
  );

create policy "Users can delete their own trip photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'trip-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.trips
      where trips.id::text = (storage.foldername(objects.name))[2]
        and trips.user_id = (select auth.uid())
    )
  );

commit;
