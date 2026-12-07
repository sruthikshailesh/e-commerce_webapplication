# E-Commerce Store

A small online store built as a student project with plain HTML, CSS and vanilla JavaScript on the
front end, and Supabase (PostgreSQL, Auth, Row Level Security and one RPC function) on the back end.
Visitors can browse a product catalog and open a product page; signed-in users can add products to a
cart, change quantities, remove items, check out, and follow their orders; and users with the `admin`
role can manage products and move orders through their statuses. There is no build step and no
application server: the browser talks to Supabase directly, and the database decides who may do what.

## Features

- **Product catalog** — grid of all products with image, name, price and stock state, readable without
  an account.
- **Product detail page** — description, price, stock, quantity picker and "Add to cart", with stock
  limits enforced before writing.
- **Shopping cart** — one row per user and product, quantity −/+ controls, per-line and grand totals,
  remove, and an empty-cart state.
- **Checkout** — a single Supabase RPC call (`place_order`) that locks the cart, checks stock, creates
  the order and its lines, reduces stock, sets the total and empties the cart, all in one transaction.
- **Login and roles** — email/password sign-up and sign-in through Supabase Auth; every new account gets
  a `profiles` row with role `user`; admins get an extra Admin link and admin page.
- **My orders** — the signed-in user's orders with status badges, dates, totals and line items.
- **Product management (admin)** — add, edit and delete products from the admin page.
- **Order management (admin)** — see every order and change its status (pending, paid, shipped,
  delivered, cancelled).
- **PostgreSQL database** — five tables with foreign keys, check constraints and RLS policies; access
  rules live in the database, not in the browser code.

## Tech stack

| Part | What is used |
| --- | --- |
| Database, auth, API | Supabase — PostgreSQL, Supabase Auth, Row Level Security, RPC (`place_order`) |
| Front end | HTML, CSS, vanilla JavaScript (ES modules) |
| Supabase client | `supabase-js` v2 from the jsDelivr CDN |
| Tooling | Git and GitHub; Python's `http.server` for local development |

No framework, bundler, Node server or Flask app is used. The pages call the Supabase REST and RPC
endpoints directly.

## Project structure

```
ecommerce-store/
├── index.html            Product catalog (public)
├── product.html          Product detail, quantity picker, add to cart
├── cart.html             Cart lines, totals and the Checkout button
├── orders.html           The signed-in user's order history
├── admin.html            Admin products table/form and orders table
├── login.html            Login and sign-up forms
├── css/
│   └── style.css         All styling: layout, nav, cards, cart, badges, tables
├── js/
│   ├── config.js         Supabase Project URL and anon (publishable) key
│   ├── supabase.js       Creates the single shared Supabase client
│   ├── auth.js           Session helpers, role checks, nav bar, login page forms
│   ├── ui.js             Shared helpers: money formatting, messages, product images
│   ├── catalog.js        Loads and renders the product grid
│   ├── product.js        Single product page and add-to-cart logic
│   ├── cart.js           Cart list, quantity/remove handling, checkout call
│   ├── orders.js         Renders the user's orders
│   └── admin.js          Product CRUD and order status updates
├── sql/
│   └── schema.sql        Full database schema: tables, trigger, roles, RLS, place_order()
└── README.md             This file
```

## Setup

1. **Create a Supabase project** at <https://supabase.com>. Note the project URL and the anon
   (publishable) key from *Project Settings → API*.

2. **Run the schema.** Open the SQL Editor, paste the whole of `sql/schema.sql`, and run it. The file is
   in phase order (tables → trigger → roles → grants and RLS → `place_order()`), so run it top to
   bottom. It uses plain `create table`, so it must be run in a **new** project. To start over in an
   existing one, first drop the old tables as the file's header comment describes:
   `drop table if exists order_items, orders, cart_items, products, profiles cascade;`

3. **Turn off email confirmation** (for development): *Authentication → Sign In / Providers → Email →
   Confirm email* off. With it on, sign-up returns no session and the login page tells the user to
   check their inbox instead of logging them in.

4. **Add your credentials** to `js/config.js`:

   ```js
   export const SUPABASE_URL = "https://YOUR_PROJECT_REF.supabase.co";
   export const SUPABASE_ANON_KEY = "YOUR_ANON_KEY";
   ```

   Use the **anon / publishable** key only. The `service_role` key bypasses RLS completely and must
   never appear in this repository or in front-end code.

5. **Run a local server** from the project folder and open the site:

   ```bash
   cd ecommerce-store
   python3 -m http.server 8000
   ```

   Then visit <http://localhost:8000>. (Open it through the server, not as a `file://` path, so the
   ES modules load.)

## How to make an admin

1. Sign up normally in the app — that account is created with role `user`.
2. In the Supabase SQL Editor, run the promotion statement from `sql/schema.sql`, replacing the
   placeholder with your own email:

   ```sql
   update public.profiles
     set role = 'admin'
     where id = (select id from auth.users where email = 'YOUR_EMAIL_HERE');
   ```

3. Log out and back in (the nav and the admin page read the role on load).

Users cannot promote themselves: the `authenticated` role holds an `UPDATE` grant on the `full_name`
column of `profiles` and nothing else, so any attempt to change `role` is rejected by the database.

## Database design

| Table | Columns | Key relationships |
| --- | --- | --- |
| `profiles` | `id uuid` (PK), `full_name text`, `role text` (`user`/`admin`, default `user`), `created_at timestamptz` | `id → auth.users(id)`, deleted with the user |
| `products` | `id bigint` identity (PK), `name text`, `description text`, `price numeric(10,2)`, `stock int`, `image_url text`, `created_at timestamptz` | none |
| `cart_items` | `id bigint` identity (PK), `user_id uuid`, `product_id bigint`, `quantity int` (default 1), unique on `(user_id, product_id)` | `user_id → auth.users(id)`; `product_id → products(id)` (cascade) |
| `orders` | `id bigint` identity (PK), `user_id uuid`, `status text` (default `pending`), `total numeric(10,2)`, `created_at timestamptz` | `user_id → auth.users(id)`, deleted with the user |
| `order_items` | `id bigint` identity (PK), `order_id bigint`, `product_id bigint`, `quantity int`, `price_at_purchase numeric(10,2)` | `order_id → orders(id)` (cascade); `product_id → products(id)` — **no cascade** |

Plain-text diagram:

```
auth.users
 ├── profiles      (id            -> auth.users)
 ├── cart_items    (user_id       -> auth.users, product_id -> products)
 └── orders        (user_id       -> auth.users)
                      └── order_items (order_id -> orders, product_id -> products)

products
 ├── cart_items    (product_id    -> products)
 └── order_items   (product_id    -> products)
```

Check constraints keep the data sane: `price >= 0`, `stock >= 0`, `quantity > 0`, and `status` limited
to the five allowed values.

## Security model

Access is decided by three layers in the database, and a statement must pass all three:

| Layer | Question it answers | Where it lives |
| --- | --- | --- |
| Grants | May this role attempt this operation on this table? | `revoke all … from anon, authenticated` then the narrow `grant` list |
| RLS policies | Which rows may it see or change? | 13 policies on the five tables |
| Column grants | Which columns may it write? | `grant update (full_name) on profiles` |

What each role can actually do:

| Role | Allowed |
| --- | --- |
| `anon` (logged out) | `select` on `products` only — the public catalog |
| `authenticated` (user) | `select` on `products`; full CRUD on **their own** `cart_items`; `select` their own `orders` and their lines in `order_items`; `select` their own `profiles` row; `update` their own `full_name`; execute `place_order()` |
| `authenticated` (admin) | The above, plus insert/update/delete `products`, read every `orders` row and change order status, read every profile |
| `service_role` | Not used by this app. It bypasses RLS and must never be in the browser or the repo |

**Why `place_order()` is `security definer`.** Phase 4 gives `authenticated` no `INSERT` grant or policy
on `orders` and `order_items`, and no way to update `products.stock`, so the browser cannot write those
tables. The function runs with its owner's rights and performs those writes itself. That is safe because
it takes no arguments and uses only `auth.uid()` (so a caller can only check out their own cart), sets
`search_path = public` (so no other schema can hijack its table names), and returns just the new order
id. It is executable by `authenticated` only — a guest must log in first.

## API overview

The app never talks to a bespoke server. It uses the endpoints Supabase generates:

| Endpoint | Purpose |
| --- | --- |
| `GET /rest/v1/products?select=id,name,price,stock,image_url&order=id` | Catalog |
| `GET /rest/v1/products?select=*&id=eq.1` | One product |
| `GET /rest/v1/cart_items?select=id,quantity,product_id,products(name,price,stock)` | The caller's cart |
| `POST /rest/v1/cart_items`, `PATCH /rest/v1/cart_items?id=eq.…`, `DELETE /rest/v1/cart_items?id=eq.…` | Add, change and remove cart lines |
| `POST /rest/v1/rpc/place_order` | Checkout (returns the new order id) |
| `GET /rest/v1/orders?select=id,status,total,created_at,order_items(quantity,price_at_purchase,products(name))` | Order history |
| `POST /rest/v1/products`, `PATCH /rest/v1/products?id=eq.…`, `DELETE /rest/v1/products?id=eq.…` | Admin product management |
| `PATCH /rest/v1/orders?id=eq.…` with `{ "status": "shipped" }` | Admin order status change |

Every request carries the `apikey` header (the anon key) and, when signed in, the user's access token
as `Authorization: Bearer …`. Any endpoint whose table is under RLS returns only what the policies allow
for that caller — an anonymous request to `cart_items` returns nothing, and a non-admin write to
`products` comes back as a row-level security error. So the session is what decides the results, even
though the same URL is used by everyone.

## Business rules

- **Stock is reduced at checkout**, by exactly the quantity purchased, inside `place_order()`.
- **The cart is cleared at checkout** — the same call converts its rows into an order and deletes them.
- **`price_at_purchase` preserves the price at the time of purchase**, so later price changes never
  rewrite old orders.
- **Products on past orders cannot be deleted.** `order_items.product_id` has no `ON DELETE CASCADE`, so
  the database refuses the delete and order history stays complete.
- **Quantities cannot exceed stock.** The product page refuses to add more than is available, the cart's
  `+` stops at the stock count, and `place_order()` re-checks every line and raises
  `Not enough stock for <name>: only <n> left`.
- **Checkout requires a logged-in user with a non-empty cart**, otherwise it raises `Not logged in` or
  `Cart is empty`.

## Known limitations

- A product that appears on an existing order cannot be deleted (the foreign key prevents it). This is
  intentional; edit the product instead, or delete the order history manually first.
- No payment integration — orders are created with status `pending` and never charged.
- No image upload; products store an `image_url` string pointing at an image hosted elsewhere.
- No password reset UI. Supabase's built-in reset flow is not wired into the pages.
- Orders can only be created through the `place_order()` RPC; the browser has no direct `INSERT` access
  to `orders` or `order_items`.
- Order status can only be changed by an admin; users can read their orders but not edit them.
- `sql/schema.sql` creates tables without `if not exists`, so it is meant for a new project (or after
  dropping the old tables). Policies and `place_order()` are safe to re-run on their own.

## Testing checklist

Nothing is ticked yet — work through these and check them off yourself.

**User flow**

- [ ] Logged out, `index.html` lists the products with prices and stock state.
- [ ] A product with a broken or empty image shows "No image" instead of a broken image icon.
- [ ] `product.html?id=<id>` shows that product; `product.html?id=abc` and a missing id show "Product not found."
- [ ] Logged out, clicking "Add to cart" sends you to the login page, and after logging in you return to that product.
- [ ] Adding a product creates a cart row; adding it again increases the quantity instead of duplicating the row.
- [ ] Adding more than the available stock shows "You already have N in your cart, and only M are in stock." and writes nothing.
- [ ] An out-of-stock product shows "Out of stock" and a disabled button.
- [ ] `cart.html` shows each line with unit price, quantity controls, line total and Remove.
- [ ] `−` at quantity 1 does not delete the row; Remove does.
- [ ] `+` stops at the available stock.
- [ ] The grand total updates after every quantity change and removal.
- [ ] An empty cart shows "Your cart is empty" and hides the Checkout button.
- [ ] Checkout with an empty cart shows "Cart is empty" and creates no order.
- [ ] Checkout with a quantity above stock shows the "Not enough stock" message, and stock and cart are unchanged.
- [ ] A valid checkout shows "Order #<id> placed!", redirects to `orders.html`, and the order appears with its items and `pending` status.
- [ ] After checkout, the cart is empty and `products.stock` dropped by the quantity bought.
- [ ] Another user's cart and orders are not visible.
- [ ] Logged out, running `await supabase.rpc('place_order')` in the console returns an error, not an order.
- [ ] A product name like `<b>bold</b>` displays as plain text in the catalog, product page and order lines.

**Admin flow**

- [ ] A normal user does not see the Admin link.
- [ ] A normal user opening `admin.html` directly is sent back to the catalog with the access-denied message.
- [ ] An admin sees the Admin link and can open `admin.html`.
- [ ] Adding a product from the admin form makes it appear in the table and in the catalog.
- [ ] Editing a product updates its values everywhere.
- [ ] Deleting a product that is not on any order removes it.
- [ ] Deleting a product that is on an order fails with a foreign-key message and leaves the order intact.
- [ ] A normal user attempting a product `insert` from the browser console is refused by RLS.
- [ ] An admin can change an order's status; the new status survives a refresh and shows the right badge colour.
- [ ] A normal user attempting to change an order status is refused by RLS.

## Screenshots

TODO: add an image after running the app locally.

### Catalog

TODO: screenshot of `index.html` (logged out and logged in) — add `docs/catalog.png` and reference it here.

### Cart

TODO: screenshot of `cart.html` with a couple of lines and a total — add `docs/cart.png` and reference it here.

### Admin

TODO: screenshot of `admin.html` showing the products table, the form and an order status dropdown —
add `docs/admin.png` and reference it here.

## Author and license

- **Author:** YOUR NAME
- **License:** Not specified
