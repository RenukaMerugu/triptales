begin;

do $$
begin
  if to_regprocedure('storage.allow_only_operation(text)') is null then
    raise exception 'The storage.allow_only_operation(text) helper is required for profile photos.';
  end if;
end
$$;

create table public.traveler_profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  public_id uuid not null unique default gen_random_uuid(),
  display_name text not null default 'Traveler' check (char_length(btrim(display_name)) between 1 and 80),
  avatar_path text,
  profile_complete boolean not null default false
);

alter table public.traveler_profiles enable row level security;
revoke all on public.traveler_profiles from public, anon, authenticated;
grant select on public.traveler_profiles to authenticated;
grant insert (user_id, display_name, avatar_path, profile_complete) on public.traveler_profiles to authenticated;
grant update (display_name, avatar_path, profile_complete) on public.traveler_profiles to authenticated;

create policy "Users can view their own traveler profile"
  on public.traveler_profiles for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Users can create their own traveler profile"
  on public.traveler_profiles for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (avatar_path is null or (
      (storage.foldername(avatar_path))[1] = (select auth.uid())::text
      and array_length(storage.foldername(avatar_path), 1) = 1
    ))
  );

create policy "Users can update their own traveler profile"
  on public.traveler_profiles for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (avatar_path is null or (
      (storage.foldername(avatar_path))[1] = (select auth.uid())::text
      and array_length(storage.foldername(avatar_path), 1) = 1
    ))
  );

insert into public.traveler_profiles (user_id)
select distinct user_id from public.trips
on conflict (user_id) do nothing;

create function public.ensure_traveler_profile()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.traveler_profiles (user_id) values (new.user_id)
  on conflict (user_id) do nothing;
  return new;
end
$$;
revoke all on function public.ensure_traveler_profile() from public, anon, authenticated;

create trigger create_traveler_profile_after_trip
  after insert on public.trips
  for each row execute function public.ensure_traveler_profile();

create function public.public_traveler_trips(traveler uuid default null)
returns table (
  id uuid, title text, destination text, description text, start_date date, end_date date,
  created_at timestamptz, is_public boolean, traveler_id uuid, display_name text, avatar_path text
)
language sql stable security definer set search_path = ''
as $$
  select t.id, t.title, t.destination, t.description, t.start_date, t.end_date,
    t.created_at, t.is_public, p.public_id, p.display_name, p.avatar_path
  from public.trips t
  join public.traveler_profiles p on p.user_id = t.user_id
  where t.is_public and (traveler is null or p.public_id = traveler)
  order by t.created_at desc
$$;
revoke all on function public.public_traveler_trips(uuid) from public, anon, authenticated;
grant execute on function public.public_traveler_trips(uuid) to anon, authenticated;

create function public.is_public_traveler_avatar(photo_path text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.traveler_profiles p
    join public.trips t on t.user_id = p.user_id
    where p.avatar_path = photo_path and t.is_public
  )
$$;
revoke all on function public.is_public_traveler_avatar(text) from public, anon, authenticated;
grant execute on function public.is_public_traveler_avatar(text) to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('traveler-avatars', 'traveler-avatars', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "Users can upload their own traveler photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'traveler-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can view their own traveler photos"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'traveler-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can delete their own traveler photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'traveler-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Anyone can download avatars of public travelers"
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'traveler-avatars'
    and storage.allow_only_operation('object.get_authenticated')
    and public.is_public_traveler_avatar(name)
  );

commit;
