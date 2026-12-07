-- E-Commerce Store schema — Phase 2: tables and the new-user trigger.
--
-- IMPORTANT: run this in a NEW Supabase project the first time. It uses plain
-- "create table" (no "if not exists"), so re-running it in the same project
-- will error with "relation already exists". To start over, drop the old
-- tables first:
--   drop table if exists order_items, orders, cart_items, products, profiles cascade;
--
-- No Row Level Security in this file — that comes in Phase 4.

-- ---------------------------------------------------------------------------
-- profiles
-- One row per user. Holds the display name and the role ('user' or 'admin').
-- The row is created automatically by the trigger at the bottom of this file
-- when someone signs up.
-- ---------------------------------------------------------------------------
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz default now()
);

-- ---------------------------------------------------------------------------
-- products
-- The catalog: name, description, price, stock count and an image URL.
-- ---------------------------------------------------------------------------
create table products (
  id bigint generated always as identity primary key,
  name text not null,
  description text,
  price numeric(10,2) not null check (price >= 0),
  stock int not null default 0 check (stock >= 0),
  image_url text,
  created_at timestamptz default now()
);

-- ---------------------------------------------------------------------------
-- cart_items
-- What each user currently has in their cart. One row per user + product,
-- so adding the same product twice just bumps the quantity.
-- ---------------------------------------------------------------------------
create table cart_items (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id bigint not null references products(id) on delete cascade,
  quantity int not null default 1 check (quantity > 0),
  unique (user_id, product_id)
);

-- ---------------------------------------------------------------------------
-- orders
-- One row per checkout. The status moves through pending, paid, shipped,
-- delivered or cancelled, and total is the order amount.
-- ---------------------------------------------------------------------------
create table orders (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'paid', 'shipped', 'delivered', 'cancelled')),
  total numeric(10,2) not null default 0,
  created_at timestamptz default now()
);

-- ---------------------------------------------------------------------------
-- order_items
-- The lines of an order: which product, how many, and the price it had at
-- the time of purchase (so later price changes don't rewrite old orders).
-- ---------------------------------------------------------------------------
create table order_items (
  id bigint generated always as identity primary key,
  order_id bigint not null references orders(id) on delete cascade,
  product_id bigint not null references products(id),
  quantity int not null check (quantity > 0),
  price_at_purchase numeric(10,2) not null
);

-- ---------------------------------------------------------------------------
-- handle_new_user()
-- Runs when a user signs up. Copies the new auth user's id and the full_name
-- they signed up with into a new profiles row, with the default role 'user'.
-- security definer lets it write to profiles even though the signup request
-- comes from an anonymous client.
-- ---------------------------------------------------------------------------
create function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data->>'full_name');
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- on_auth_user_created
-- Wires the function above to auth.users, so every new signup gets a profile.
-- ---------------------------------------------------------------------------
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function handle_new_user();

-- ===========================================================================
-- PHASE 3: roles
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- is_admin()
-- Returns true when the logged-in user (auth.uid()) has role 'admin' in
-- profiles. security definer means it reads profiles with the permission of
-- the function's owner, which is what lets RLS policies (Phase 4) call it
-- without re-entering profiles' own policies.
-- ---------------------------------------------------------------------------
create function is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- ---------------------------------------------------------------------------
-- Stop users from changing their own role
--
-- Supabase gives the 'authenticated' role UPDATE on the whole profiles table by
-- default, which would let any user set their own role to 'admin'. The revoke
-- below takes that table-wide UPDATE away. The grant after it hands back
-- permission on ONE column, full_name.
--
-- The order matters: a column grant cannot narrow a table grant, so without the
-- revoke first the grant would change nothing. This combination works only
-- because the grant names just full_name — an UPDATE that touches role is then
-- rejected with "permission denied for table profiles", while updating
-- full_name still succeeds.
-- ---------------------------------------------------------------------------
revoke update on public.profiles from authenticated;
grant update (full_name) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- MANUAL STEP — promoting an account to admin (NOT run by this file)
--
-- Replace YOUR_EMAIL_HERE with your own email, then run this once by hand in
-- the Supabase SQL Editor. It is commented out on purpose: the app can never
-- do this, because authenticated users may only update full_name.
--
-- update public.profiles
--   set role = 'admin'
--   where id = (select id from auth.users where email = 'YOUR_EMAIL_HERE');
-- ---------------------------------------------------------------------------
