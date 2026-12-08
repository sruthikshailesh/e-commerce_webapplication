-- E-Commerce Store — Phase 8: seed products.
--
-- Run this in the Supabase SQL Editor after schema.sql.
-- It is safe to run again. It does not delete anything.
--
-- How the safety works: the 24 rows are listed once in a "values" list. The
-- insert only takes a row when no product with that exact name exists yet, so
-- a second run adds nothing and an existing product is never updated. There is
-- no DELETE or TRUNCATE anywhere in this file, and nothing here touches
-- schema.sql.
--
-- Images point at picsum.photos with a fixed seed per product, so each product
-- always gets the same picture and no image files live in the repo.

insert into public.products (name, description, price, stock, image_url)
select
  v.name,
  v.description,
  v.price,
  v.stock,
  'https://picsum.photos/seed/' || v.slug || '/800/600'
from (
  values
    ('Wireless Headphones',    'Over-ear Bluetooth headphones with 30-hour battery life.',  79.99, 25, 'wireless-headphones'),
    ('Mechanical Keyboard',    'Compact RGB keyboard with hot-swappable switches.',         109.00, 12, 'mechanical-keyboard'),
    ('USB-C Hub',              'Seven-in-one hub with HDMI, USB 3.0, and SD card reader.',   39.50, 40, 'usb-c-hub'),
    ('Portable SSD 1TB',       'Pocket-sized solid state drive with fast USB-C transfers.', 129.99,  8, 'portable-ssd-1tb'),
    ('Smart Watch',            'Fitness tracking, heart rate sensor, and water resistance.', 149.00, 15, 'smart-watch'),
    ('Bluetooth Speaker',      'Waterproof speaker with 12-hour playtime.',                  49.99, 30, 'bluetooth-speaker'),
    ('Gaming Mouse',           'Lightweight wired mouse with adjustable DPI.',               34.99, 50, 'gaming-mouse'),
    ('4K Webcam',              'Ultra HD webcam with auto light correction.',                89.00,  0, '4k-webcam'),
    ('Laptop Stand',           'Adjustable aluminum stand for better posture.',              27.50, 60, 'laptop-stand'),
    ('Desk Lamp',              'LED lamp with five brightness levels and a USB charging port.', 32.00, 22, 'desk-lamp'),
    ('Coffee Mug',             'Ceramic mug, 350 ml, dishwasher safe.',                      12.99, 100, 'coffee-mug'),
    ('Water Bottle',           'Insulated steel bottle that keeps drinks cold for 24 hours.', 18.00, 70, 'water-bottle'),
    ('Notebook Set',           'Three hardcover notebooks with dotted pages.',               14.50, 45, 'notebook-set'),
    ('Backpack',               'Water-resistant laptop backpack with a 15-inch sleeve.',      59.99, 18, 'backpack'),
    ('Running Shoes',          'Lightweight cushioned running shoes.',                       94.99, 20, 'running-shoes'),
    ('Yoga Mat',               'Non-slip 6 mm mat with carrying strap.',                     29.99, 35, 'yoga-mat'),
    ('Desk Plant',             'Low-maintenance succulent in a ceramic pot.',                 16.75,  0, 'desk-plant'),
    ('Board Game',             'Family strategy game for two to six players.',               24.99, 14, 'board-game'),
    ('Sunglasses',             'Polarized UV400 sunglasses with a metal frame.',             45.00, 26, 'sunglasses'),
    ('Phone Case',             'Shock-absorbing case with a matte finish.',                  15.99, 90, 'phone-case'),
    ('Power Bank 20000mAh',    'Fast-charging battery pack with two USB outputs.',           36.50, 33, 'power-bank-20000mah'),
    ('Graphic Tee',            '100% cotton tee in six sizes.',                              21.00, 55, 'graphic-tee'),
    ('Electric Kettle',        '1.7-litre kettle with auto shut-off.',                       42.00, 16, 'electric-kettle'),
    ('Cookbook',               'Seventy weeknight recipes with step-by-step photos.',        22.95, 19, 'cookbook')
) as v (name, description, price, stock, slug)
where not exists (
  select 1
  from public.products p
  where p.name = v.name
);
