-- Optional customer delivery details; existing owner-only RLS remains in force.
alter table public.customer_profiles
  add column if not exists cpf text check (cpf is null or cpf ~ '^[0-9]{11}$'),
  add column if not exists postal_code text check (postal_code is null or postal_code ~ '^[0-9]{8}$'),
  add column if not exists street text check (char_length(street) <= 160),
  add column if not exists address_number text check (char_length(address_number) <= 24),
  add column if not exists complement text check (char_length(complement) <= 100),
  add column if not exists neighborhood text check (char_length(neighborhood) <= 100),
  add column if not exists city text check (char_length(city) <= 100),
  add column if not exists state text check (state is null or state in ('AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'));
revoke all on public.customer_profiles from anon, public;
grant select, insert, update on public.customer_profiles to authenticated;
