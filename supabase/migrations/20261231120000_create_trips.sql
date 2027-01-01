begin;

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  destination text not null check (char_length(btrim(destination)) between 1 and 160),
  description text not null default '' check (char_length(description) <= 5000),
  start_date date,
  end_date date,
  created_at timestamptz not null default now(),
  constraint trips_valid_dates check (start_date is null or end_date is null or end_date >= start_date)
);

create index trips_user_created_idx on public.trips (user_id, created_at desc);

alter table public.trips enable row level security;

revoke all on table public.trips from public, anon, authenticated;
grant select, insert, update, delete on table public.trips to authenticated;

create policy "Users can view their own trips"
  on public.trips for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own trips"
  on public.trips for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own trips"
  on public.trips for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own trips"
  on public.trips for delete to authenticated
  using ((select auth.uid()) = user_id);

commit;
