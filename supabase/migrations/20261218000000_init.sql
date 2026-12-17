-- AutoHelp KG: accounts, orders and favourites.
-- Every table has row level security: a signed-in user can only see and change their own rows.
-- The anon key shipped in the browser is public by design; these policies are what protect the data.

-- ── Order numbers ────────────────────────────────────────────────────────────
create sequence public.order_number start 1043;

-- ── Profiles: one row per auth user ─────────────────────────────────────────
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null default '' check (char_length(name) <= 80),
  phone       text check (char_length(phone) <= 20),
  car         text not null default '' check (char_length(car) <= 120),
  role        text not null default 'client' check (role in ('client', 'provider')),
  services    text[] not null default '{}'
              check (services <@ array['tow', 'battery', 'tire', 'fuel', 'mechanic']),
  created_at  timestamptz not null default now()
);

-- A profile is created for every new auth user (phone sign-in or anonymous demo visitor).
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, phone) values (new.id, new.phone);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── Orders ───────────────────────────────────────────────────────────────────
create table public.orders (
  id           text primary key default ('AH-' || nextval('public.order_number')),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  service      text not null check (service in ('tow', 'battery', 'tire', 'fuel', 'mechanic')),
  pickup       jsonb not null,
  destination  jsonb,
  description  text not null default '' check (char_length(description) <= 300),
  price        integer not null check (price between 100 and 100000),
  agreed       integer check (agreed between 100 and 100000),
  urgent       boolean not null default false,
  status       text not null default 'searching'
               check (status in ('searching', 'accepted', 'enroute', 'inprogress', 'completed', 'cancelled')),
  provider_id  text,
  rating       smallint check (rating between 1 and 5),
  offers       jsonb not null default '[]',
  round        integer not null default 0 check (round >= 0),
  progress     real not null default 0 check (progress between 0 and 1),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index orders_user_created_idx on public.orders (user_id, created_at desc);

create function public.set_updated_at() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger orders_set_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

-- ── Favourite providers ──────────────────────────────────────────────────────
create table public.favorites (
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  provider_id  text not null check (char_length(provider_id) <= 40),
  created_at   timestamptz not null default now(),
  primary key (user_id, provider_id)
);

-- ── Row level security ───────────────────────────────────────────────────────
alter table public.profiles  enable row level security;
alter table public.orders    enable row level security;
alter table public.favorites enable row level security;

-- Profiles are created by the trigger above, never by the client, so there is no insert policy.
create policy "profiles: read own"   on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "profiles: update own" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "orders: read own"   on public.orders for select to authenticated using (user_id = (select auth.uid()));
create policy "orders: insert own" on public.orders for insert to authenticated with check (user_id = (select auth.uid()));
create policy "orders: update own" on public.orders for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "orders: delete own" on public.orders for delete to authenticated using (user_id = (select auth.uid()));

create policy "favorites: read own"   on public.favorites for select to authenticated using (user_id = (select auth.uid()));
create policy "favorites: insert own" on public.favorites for insert to authenticated with check (user_id = (select auth.uid()));
create policy "favorites: delete own" on public.favorites for delete to authenticated using (user_id = (select auth.uid()));

-- ── Privileges ───────────────────────────────────────────────────────────────
-- Visitors without a session (the plain anon role) get nothing. Signed-in users (anonymous demo
-- visitors included) get only what the policies allow.
revoke all on public.profiles, public.orders, public.favorites from anon;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.orders to authenticated;
grant select, insert, delete on public.favorites to authenticated;
grant usage on sequence public.order_number to authenticated;
