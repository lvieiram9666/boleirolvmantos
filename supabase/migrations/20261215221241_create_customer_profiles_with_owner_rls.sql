create table if not exists public.customer_profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null default '' check (char_length(display_name) <= 80),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.customer_profiles enable row level security;
revoke all on public.customer_profiles from anon;
grant select, insert, update on public.customer_profiles to authenticated;
create policy "profile_owner_select" on public.customer_profiles for select to authenticated using ((select auth.uid()) = id);
create policy "profile_owner_insert" on public.customer_profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "profile_owner_update" on public.customer_profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);