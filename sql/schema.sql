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

-- ===========================================================================
-- PHASE 4: ROW LEVEL SECURITY
-- ===========================================================================
--
-- Three separate checks decide whether a query succeeds:
--
--   Grants        — may this role attempt this operation on this table at all?
--   RLS policies — which rows may it see or change?
--   Column grants — which columns may it actually write?
--
-- A query must pass all three. Grants are checked first, then RLS, then the
-- column list. Grants alone never keep one user out of another user's rows,
-- and policies alone are useless if the role has no grant. That is why both
-- appear below.
--
-- Safe to re-run: every policy is dropped first.

-- ---------------------------------------------------------------------------
-- Step 1: remove the default privileges
--
-- Supabase grants anon and authenticated broad access to every table in the
-- public schema by default. Revoking that first means the grants in Step 2 are
-- the complete list of what is allowed — anything not listed is denied.
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke all on all tables in schema public from authenticated;

-- ---------------------------------------------------------------------------
-- Step 2: hand back only what each table needs
--
-- These are layer one: which operations a role may attempt. They say nothing
-- about which rows — that is what the policies in Step 4 decide.
-- ---------------------------------------------------------------------------

-- Products: readable by everyone, including logged-out visitors, so the
-- catalog works without an account.
grant select on public.products to anon, authenticated;

-- Products: writing needs an admin. A grant cannot express "admins only", so
-- this is deliberately broad and the admin policies in Step 4 are what
-- actually restrict it.
grant insert, update, delete on public.products to authenticated;

-- Cart: a signed-in user manages their own cart rows (RLS keeps them to their
-- own rows, and guests get nothing).
grant select, insert, update, delete on public.cart_items to authenticated;

-- Orders: users read their own, admins read all and change status.
-- No INSERT on purpose — orders are created only by place_order() in Phase 5,
-- a security definer function that inserts on the user's behalf.
grant select, update on public.orders to authenticated;

-- Order lines: readable (only through orders the user is allowed to see).
-- No INSERT on purpose for the same reason — place_order() writes them in
-- Phase 5.
grant select on public.order_items to authenticated;

-- Profiles: read, plus update of ONE column. The column-level grant is what
-- stops a user from setting their own role to 'admin'. Re-granted here because
-- the revoke in Step 1 removed the Phase 3 version of it.
grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Step 3: turn row level security on
--
-- From here on each table returns no rows unless a policy allows them. The
-- table owner (and security definer functions like handle_new_user() and
-- is_admin()) still bypass RLS, which is intended.
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- ---------------------------------------------------------------------------
-- Step 4: policies
-- ---------------------------------------------------------------------------

-- Products ------------------------------------------------------------------

-- The catalog is public: anyone, signed in or not, can read every product.
drop policy if exists "Anyone can read products" on public.products;
create policy "Anyone can read products"
  on public.products
  for select
  to anon, authenticated
  using (true);

-- Only admins may add products.
drop policy if exists "Admins can insert products" on public.products;
create policy "Admins can insert products"
  on public.products
  for insert
  to authenticated
  with check (is_admin());

-- Only admins may edit products (using = which rows, with check = the result).
drop policy if exists "Admins can update products" on public.products;
create policy "Admins can update products"
  on public.products
  for update
  to authenticated
  using (is_admin())
  with check (is_admin());

-- Only admins may delete products.
drop policy if exists "Admins can delete products" on public.products;
create policy "Admins can delete products"
  on public.products
  for delete
  to authenticated
  using (is_admin());

-- Cart items ----------------------------------------------------------------

-- Each user sees only their own cart rows.
drop policy if exists "Users read own cart" on public.cart_items;
create policy "Users read own cart"
  on public.cart_items
  for select
  to authenticated
  using (user_id = auth.uid());

-- A user may only add rows that belong to them (no adding to someone's cart).
drop policy if exists "Users add to own cart" on public.cart_items;
create policy "Users add to own cart"
  on public.cart_items
  for insert
  to authenticated
  with check (user_id = auth.uid());

-- A user may change only their own rows, and cannot reassign them to someone
-- else (the with check re-tests user_id on the new row).
drop policy if exists "Users change own cart" on public.cart_items;
create policy "Users change own cart"
  on public.cart_items
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- A user may delete only their own cart rows.
drop policy if exists "Users remove from own cart" on public.cart_items;
create policy "Users remove from own cart"
  on public.cart_items
  for delete
  to authenticated
  using (user_id = auth.uid());

-- Orders --------------------------------------------------------------------

-- Users see their own orders; admins see every order.
drop policy if exists "Users read own orders" on public.orders;
create policy "Users read own orders"
  on public.orders
  for select
  to authenticated
  using (user_id = auth.uid() or is_admin());

-- Only admins may change an order (in practice, its status).
drop policy if exists "Admins update order status" on public.orders;
create policy "Admins update order status"
  on public.orders
  for update
  to authenticated
  using (is_admin())
  with check (is_admin());

-- There is deliberately no INSERT or DELETE policy on orders: those operations
-- are refused by RLS for everyone, and orders only come into existence through
-- place_order() in Phase 5 (security definer bypasses RLS by design).

-- Order items ---------------------------------------------------------------

-- A user can read an order line only if the order it belongs to is theirs.
-- The exists() walks to the parent order; because that subquery is itself
-- subject to the orders policy, the owner/admin rule is applied there too.
drop policy if exists "Users read own order items" on public.order_items;
create policy "Users read own order items"
  on public.order_items
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.orders o
      where o.id = order_items.order_id
        and (o.user_id = auth.uid() or is_admin())
    )
  );

-- Again no INSERT or DELETE policy: place_order() creates these lines in
-- Phase 5, and nothing in the browser may.

-- Profiles ------------------------------------------------------------------

-- A user reads their own profile; admins read all of them.
drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile"
  on public.profiles
  for select
  to authenticated
  using (id = auth.uid() or is_admin());

-- A user may update their own profile row — but only the columns they hold a
-- grant for. Phase 3's column grant allows full_name and nothing else, so an
-- attempt to change role is rejected at the privilege stage before RLS even
-- matters. The row policy and the column grant protect different things.
drop policy if exists "Users update own name" on public.profiles;
create policy "Users update own name"
  on public.profiles
  for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- ---------------------------------------------------------------------------
-- Summary of the three layers
--
-- Grants answer "may this role attempt this operation on this table?" — the
-- first gate, and the one that makes the whole app's surface small: anon may
-- only read products, authenticated may read a few tables and write its own
-- cart. RLS answers "which rows?" — even with a SELECT grant a user sees only
-- their own cart, orders and profile, while admins see everyone's. Column
-- grants answer "which columns?" — the profiles UPDATE grant lists full_name,
-- so role stays out of reach no matter what the row policy allows. A statement
-- must satisfy all three: privilege checked, then row policy, then column
-- list, and failing any one of them ends in an error and no change.
-- ---------------------------------------------------------------------------

-- ===========================================================================
-- PHASE 5: CHECKOUT FUNCTION
-- ===========================================================================
--
-- Checking out is more than one insert: an order, its lines, the stock counts
-- and the empty cart all have to change together. If any part fails, nothing
-- should change. That is why checkout lives in ONE database function instead
-- of several browser requests — the whole function runs as a single
-- transaction, so either every step happens or none of it does.
--
-- Safe to re-run: "create or replace function" swaps in the new version.

-- ---------------------------------------------------------------------------
-- place_order()
--
-- WHY security definer: in Phase 4 the authenticated role was given no INSERT
-- permission and no policy on orders or order_items, and no way to change
-- products.stock. So the browser cannot write those tables itself. This
-- function runs with the permissions of the user who created it (the table
-- owner), which bypasses those restrictions — and then the function body
-- itself does the work the browser was not allowed to do.
--
-- WHY it is safe:
--   * It never accepts a user id as an argument. It calls auth.uid() itself,
--     so a caller can only ever check out their own cart — there is no
--     parameter to tamper with.
--   * It sets search_path = public, so every table name it mentions resolves
--     to this schema and a caller cannot point it at a lookalike table in
--     another schema.
--   * It returns only the new order id and raises plain-text errors, so it
--     hands back nothing a normal user could not already read.
--
-- The "for update of products, cart_items" locks the cart rows AND the product
-- rows they refer to until the transaction ends. Without that, two checkouts
-- happening at the same moment could both read stock = 1, both pass the
-- check, and both sell the last item.
-- ---------------------------------------------------------------------------
create or replace function place_order()
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();       -- who is calling (null when not logged in)
  v_order_id bigint;
  v_count int;
  v_item record;
begin
  -- 1. Must be logged in. auth.uid() is trustworthy; a user cannot fake it.
  if v_user is null then
    raise exception 'Not logged in';
  end if;

  -- 2. Lock the caller's cart rows and the products they point at. The lock
  --    lasts until this transaction commits or rolls back.
  --    (No table aliases here on purpose: "for update of" names the tables
  --    as they appear in the from clause, so they must match.)
  perform 1
  from public.cart_items
  join public.products on products.id = cart_items.product_id
  where cart_items.user_id = v_user
  for update of products, cart_items;

  -- 3. Nothing to buy?
  select count(*) into v_count
  from public.cart_items
  where user_id = v_user;

  if v_count = 0 then
    raise exception 'Cart is empty';
  end if;

  -- 4. Check every line before writing anything, so a shortage stops the
  --    whole checkout instead of leaving half an order behind.
  for v_item in
    select ci.product_id,
           ci.quantity,
           p.name as product_name,
           p.stock
    from public.cart_items ci
    join public.products p on p.id = ci.product_id
    where ci.user_id = v_user
  loop
    if v_item.stock < v_item.quantity then
      raise exception 'Not enough stock for %: only % left',
        v_item.product_name, v_item.stock;
    end if;
  end loop;

  -- 5. Create the order itself. Total starts at 0 and is filled in at step 7.
  insert into public.orders (user_id, status, total)
  values (v_user, 'pending', 0)
  returning id into v_order_id;

  -- 6. Copy each cart line into order_items, remembering the price it had
  --    right now, and take that many off the shelf.
  for v_item in
    select ci.product_id, ci.quantity, p.price
    from public.cart_items ci
    join public.products p on p.id = ci.product_id
    where ci.user_id = v_user
  loop
    insert into public.order_items (order_id, product_id, quantity, price_at_purchase)
    values (v_order_id, v_item.product_id, v_item.quantity, v_item.price);

    update public.products
    set stock = stock - v_item.quantity
    where id = v_item.product_id;
  end loop;

  -- 7. Total = sum of the lines we just wrote.
  update public.orders o
  set total = (
    select coalesce(sum(oi.price_at_purchase * oi.quantity), 0)
    from public.order_items oi
    where oi.order_id = o.id
  )
  where o.id = v_order_id;

  -- 8. The cart has been turned into an order, so empty it.
  delete from public.cart_items
  where user_id = v_user;

  return v_order_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Who may call place_order()
--
-- Functions are executable by PUBLIC by default, so the revoke takes that back
-- and the grant then allows only logged-in users. There is deliberately NO
-- grant to anon: a guest has no cart, and must log in before checking out.
-- ---------------------------------------------------------------------------
revoke execute on function place_order() from public;
grant execute on function place_order() to authenticated;
