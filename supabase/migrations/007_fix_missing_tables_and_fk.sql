-- ============================================
-- Fix 1: Create staff_pins table if missing
-- ============================================
create table if not exists staff_pins (
  id uuid primary key default uuid_generate_v4(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  role text not null check (role in ('kitchen', 'reception')),
  name text not null,
  pin_hash text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_staff_pins_restaurant on staff_pins(restaurant_id);

alter table staff_pins enable row level security;

-- Drop policies first (safe if they don't exist)
do $$ begin
  drop policy if exists "Owners manage staff pins" on staff_pins;
  drop policy if exists "Public can verify staff pin" on staff_pins;
exception when others then null;
end $$;

create policy "Owners manage staff pins" on staff_pins for all using (
  restaurant_id in (select id from restaurants where owner_id = auth.uid())
);
create policy "Public can verify staff pin" on staff_pins for select using (true);

-- ============================================
-- Fix 2: Create order_status_history if missing
-- ============================================
create table if not exists order_status_history (
  id uuid primary key default uuid_generate_v4(),
  order_id uuid not null references orders(id) on delete cascade,
  status text not null,
  changed_by text,
  created_at timestamptz not null default now()
);

create index if not exists idx_order_history_order on order_status_history(order_id);

alter table order_status_history enable row level security;

do $$ begin
  drop policy if exists "Anyone can insert order history" on order_status_history;
  drop policy if exists "Public can view order history" on order_status_history;
exception when others then null;
end $$;

create policy "Anyone can insert order history" on order_status_history for insert with check (true);
create policy "Public can view order history" on order_status_history for select using (true);

-- ============================================
-- Fix 3: Add missing columns to restaurants
-- ============================================
alter table restaurants add column if not exists lat double precision;
alter table restaurants add column if not exists lng double precision;
alter table restaurants add column if not exists geofence_radius numeric(10,2) not null default 50;

-- ============================================
-- Fix 4: Add updated_at and fix status check on orders
-- ============================================
alter table orders add column if not exists updated_at timestamptz not null default now();

-- Drop old status constraint and add new one with 'recepcija'
alter table orders drop constraint if exists orders_status_check;
alter table orders add constraint orders_status_check
  check (status in ('nova', 'priprema', 'gotova', 'recepcija', 'otkazana'));

-- ============================================
-- Fix 5: Add pin column to drivers
-- ============================================
alter table drivers add column if not exists pin text not null default '';

-- ============================================
-- Fix 6: Fix deliveries.driver_id FK to allow driver deletion
-- ============================================
-- Drop old FK and recreate with ON DELETE SET NULL
alter table deliveries drop constraint if exists deliveries_driver_id_fkey;
alter table deliveries add constraint deliveries_driver_id_fkey
  foreign key (driver_id) references drivers(id) on delete set null;

-- ============================================
-- Fix 7: Allow public read on drivers (for driver login)
-- ============================================
do $$ begin
  drop policy if exists "Public can view drivers for login" on drivers;
exception when others then null;
end $$;
create policy "Public can view drivers for login" on drivers for select using (true);

-- ============================================
-- Fix 8: Allow public read/update on deliveries and orders (for staff pages)
-- ============================================
do $$ begin
  drop policy if exists "Public can view deliveries" on deliveries;
  drop policy if exists "Public can update deliveries" on deliveries;
  drop policy if exists "Public can insert deliveries" on deliveries;
  drop policy if exists "Public can view orders" on orders;
  drop policy if exists "Public can update orders" on orders;
exception when others then null;
end $$;

create policy "Public can view deliveries" on deliveries for select using (true);
create policy "Public can update deliveries" on deliveries for update using (true);
create policy "Public can insert deliveries" on deliveries for insert with check (true);
create policy "Public can view orders" on orders for select using (true);
create policy "Public can update orders" on orders for update using (true);

-- ============================================
-- Fix 9: Realtime for deliveries and order_status_history
-- ============================================
do $$ begin
  alter publication supabase_realtime add table deliveries;
exception when duplicate_object then null;
end $$;

do $$ begin
  alter publication supabase_realtime add table order_status_history;
exception when duplicate_object then null;
end $$;

-- ============================================
-- Fix 10: Triggers for order status tracking + loyalty
-- ============================================
create or replace function record_order_status_change()
returns trigger as $$
begin
  if (TG_OP = 'INSERT') then
    insert into order_status_history(order_id, status, changed_by)
    values (NEW.id, NEW.status, 'system');
  elsif (OLD.status is distinct from NEW.status) then
    insert into order_status_history(order_id, status, changed_by)
    values (NEW.id, NEW.status, 'system');
    NEW.updated_at = now();
  end if;
  return NEW;
end;
$$ language plpgsql;

drop trigger if exists trg_order_status_history on orders;
create trigger trg_order_status_history
  after insert or update on orders
  for each row
  execute function record_order_status_change();

create or replace function auto_award_loyalty_points()
returns trigger as $$
declare
  v_settings jsonb;
  v_rsd_per_point numeric;
  v_customer_id uuid;
  v_points int;
begin
  if NEW.status = 'recepcija' and (OLD.status is distinct from 'recepcija') then
    if NEW.customer_phone is not null and NEW.customer_phone != '' then
      select settings into v_settings from restaurants where id = NEW.restaurant_id;
      v_rsd_per_point := coalesce((v_settings->>'rsdPerPoint')::numeric, 1000);
      v_points := floor(NEW.total / v_rsd_per_point);

      if v_points > 0 then
        insert into customers(phone, restaurant_id, points)
        values (NEW.customer_phone, NEW.restaurant_id, 0)
        on conflict (phone, restaurant_id) do nothing;

        select id into v_customer_id from customers
        where phone = NEW.customer_phone and restaurant_id = NEW.restaurant_id;

        if v_customer_id is not null then
          insert into loyalty_events(customer_id, order_id, points, type)
          values (v_customer_id, NEW.id, v_points, 'earned');

          update customers set points = points + v_points where id = v_customer_id;
        end if;
      end if;
    end if;
  end if;
  return NEW;
end;
$$ language plpgsql;

drop trigger if exists trg_auto_loyalty_points on orders;
create trigger trg_auto_loyalty_points
  after update on orders
  for each row
  execute function auto_award_loyalty_points();
