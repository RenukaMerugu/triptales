begin;

do $$
begin
  if to_regprocedure('storage.allow_any_operation(text[])') is null then
    raise exception 'The storage.allow_any_operation(text[]) helper is required for public photo downloads.';
  end if;
  if not exists (select 1 from storage.buckets where id = 'trip-photos' and not public)
    or not exists (select 1 from storage.buckets where id = 'traveler-avatars' and not public) then
    raise exception 'The trip-photos and traveler-avatars buckets must both be private.';
  end if;
end
$$;

alter policy "Anyone can download photos of public trips"
  on storage.objects
  using (
    bucket_id = 'trip-photos'
    and storage.allow_any_operation(array['object.get_authenticated_info', 'object.get_authenticated'])
    and exists (
      select 1 from public.memories
      join public.trips on trips.id = memories.trip_id
      where memories.image_path = objects.name and trips.is_public
    )
  );

alter policy "Anyone can download avatars of public travelers"
  on storage.objects
  using (
    bucket_id = 'traveler-avatars'
    and storage.allow_any_operation(array['object.get_authenticated_info', 'object.get_authenticated'])
    and public.is_public_traveler_avatar(name)
  );

commit;
