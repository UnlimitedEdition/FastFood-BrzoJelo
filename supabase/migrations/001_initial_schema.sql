-- BrzoJelo Initial Schema

-- Enable UUID generation
create extension if not exists "uuid-ossp";

-- Restaurants
create table restaurants (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  slug text unique not null,
  address text not null default '',
  phone text not null default '',
  logo_url text,
  settings jsonb not null default '{}',
  owner_id uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create index idx_restaurants_slug on restaurants(slug);
create index idx_restaurants_owner on restaurants(owner_id);

-- Categories
create table categories (
  id uuid primary key default uuid_generate_v4(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  name text not null,
  sort_order int not null default 0
);

create index idx_categories_restaurant on categories(restaurant_id);

-- Menu Items
create table menu_items (
  id uuid primary key default uuid_generate_v4(),
  category_id uuid not null references categories(id) on delete cascade,
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  name text not null,
  description text,
  price numeric(10,2) not null,
  image_url text,
  available boolean not null default true,
  sort_order int not null default 0
);

create index idx_menu_items_category on menu_items(category_id);
create index idx_menu_items_restaurant on menu_items(restaurant_id);

-- Orders
create table orders (
  id uuid primary key default uuid_generate_v4(),
  restaurant_id uuid not null references restaurants(id),
  table_number int,
  status text not null default 'nova' check (status in ('nova', 'priprema', 'gotova', 'preuzeta', 'otkazana')),
  total numeric(10,2) not null default 0,
  type text not null default 'na_mestu' check (type in ('na_mestu', 'za_poneti', 'dostava')),
  customer_phone text,
  customer_id uuid,
  notes text,
  created_at timestamptz not null default now()
);

create index idx_orders_restaurant on orders(restaurant_id);
create index idx_orders_status on orders(status);
create index idx_orders_created on orders(created_at desc);

-- Order Items
create table order_items (
  id uuid primary key default uuid_generate_v4(),
  order_id uuid not null references orders(id) on delete cascade,
  menu_item_id uuid not null references menu_items(id),
  quantity int not null default 1,
  price numeric(10,2) not null,
  notes text
);

create index idx_order_items_order on order_items(order_id);

-- Ingredients
create table ingredients (
  id uuid primary key default uuid_generate_v4(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  name text not null,
  unit text not null,
  quantity numeric(10,2) not null default 0,
  min_threshold numeric(10,2) not null default 0
);

-- Item-Ingredient mapping
create table item_ingredients (
  menu_item_id uuid not null references menu_items(id) on delete cascade,
  ingredient_id uuid not null references ingredients(id) on delete cascade,
  quantity_used numeric(10,3) not null default 0,
  primary key (menu_item_id, ingredient_id)
);

-- Customers (loyalty)
create table customers (
  id uuid primary key default uuid_generate_v4(),
  phone text not null,
  name text,
  points int not null default 0,
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(phone, restaurant_id)
);

-- Loyalty Events
create table loyalty_events (
  id uuid primary key default uuid_generate_v4(),
  customer_id uuid not null references customers(id) on delete cascade,
  order_id uuid references orders(id),
  points int not null,
  type text not null check (type in ('earned', 'redeemed')),
  created_at timestamptz not null default now()
);

-- Drivers
create table drivers (
  id uuid primary key default uuid_generate_v4(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  name text not null,
  phone text not null,
  active boolean not null default true
);

-- Deliveries
create table deliveries (
  id uuid primary key default uuid_generate_v4(),
  order_id uuid not null references orders(id),
  driver_id uuid references drivers(id),
  status text not null default 'ceka' check (status in ('ceka', 'preuzeta', 'na_putu', 'dostavljena')),
  address text not null,
  lat double precision,
  lng double precision,
  created_at timestamptz not null default now()
);

-- Promo Campaigns
create table promo_campaigns (
  id uuid primary key default uuid_generate_v4(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  message text not null,
  channel text not null check (channel in ('sms', 'viber')),
  target_segment text not null default 'all',
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

-- ============================================
-- Row Level Security
-- ============================================

alter table restaurants enable row level security;
alter table categories enable row level security;
alter table menu_items enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table ingredients enable row level security;
alter table item_ingredients enable row level security;
alter table customers enable row level security;
alter table loyalty_events enable row level security;
alter table drivers enable row level security;
alter table deliveries enable row level security;
alter table promo_campaigns enable row level security;

-- Public read for menu (anyone can view)
create policy "Public can view restaurants" on restaurants for select using (true);
create policy "Public can view categories" on categories for select using (true);
create policy "Public can view menu items" on menu_items for select using (true);

-- Anyone can create orders (customers don't need to be logged in)
create policy "Anyone can create orders" on orders for insert with check (true);
create policy "Anyone can create order items" on order_items for insert with check (true);

-- Owners can manage their restaurant
create policy "Owners manage restaurants" on restaurants for all using (auth.uid() = owner_id);
create policy "Owners manage categories" on categories for all using (
  restaurant_id in (select id from restaurants where owner_id = auth.uid())
);
create policy "Owners manage menu items" on menu_items for all using (
  restaurant_id in (select id from restaurants where owner_id = auth.uid())
);
create policy "Owners view orders" on orders for select using (
  restaurant_id in (select id from restaurants where owner_id = auth.uid())
);
create policy "Owners update orders" on orders for update using (
  restaurant_id in (select id from restaurants where owner_id = auth.uid())
);
create policy "Owners view order items" on order_items for select using (
  order_id in (select id from orders where restaurant_id in (select id from restaurants where owner_id = auth.uid()))
);
create policy "Owners manage ingredients" on ingredients for all using (
  restaurant_id in (select id from restaurants where owner_id = auth.uid())
);
create policy "Owners manage item ingredients" on item_ingredients for all using (
  menu_item_id in (select id from menu_items where restaurant_id in (select id from restaurants where owner_id = auth.uid()))
);
create policy "Owners manage customers" on customers for all using (
  restaurant_id in (select id from restaurants where owner_id = auth.uid())
);
create policy "Owners manage loyalty" on loyalty_events for all using (
  customer_id in (select id from customers where restaurant_id in (select id from restaurants where owner_id = auth.uid()))
);
create policy "Owners manage drivers" on drivers for all using (
  restaurant_id in (select id from restaurants where owner_id = auth.uid())
);
create policy "Owners manage deliveries" on deliveries for all using (
  order_id in (select id from orders where restaurant_id in (select id from restaurants where owner_id = auth.uid()))
);
create policy "Owners manage promos" on promo_campaigns for all using (
  restaurant_id in (select id from restaurants where owner_id = auth.uid())
);

-- ============================================
-- Enable Realtime for orders
-- ============================================
alter publication supabase_realtime add table orders;
