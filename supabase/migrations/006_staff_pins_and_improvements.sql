-- Staff PINs for kitchen and reception
create table staff_pins (
  id uuid primary key default uuid_generate_v4(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  role text not null check (role in ('kitchen', 'reception')),
  name text not null,
  pin_hash text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index idx_staff_pins_restaurant on staff_pins(restaurant_id);

-- RLS
alter table staff_pins enable row level security;
create policy "Owners manage staff pins" on staff_pins for all using (
  restaurant_id in (select id from restaurants where owner_id = auth.uid())
);
-- Allow public to read for login verification (only hash comparison)
create policy "Public can verify staff pin" on staff_pins for select using (true);

-- Order status history for timeline
create table order_status_history (
  id uuid primary key default uuid_generate_v4(),
  order_id uuid not null references orders(id) on delete cascade,
  status text not null,
  changed_by text, -- 'kitchen', 'reception', 'driver', 'system', 'admin'
  created_at timestamptz not null default now()
);

create index idx_order_history_order on order_status_history(order_id);

alter table order_status_history enable row level security;
create policy "Anyone can insert order history" on order_status_history for insert with check (true);
create policy "Owners view order history" on order_status_history for select using (
  order_id in (select id from orders where restaurant_id in (select id from restaurants where owner_id = auth.uid()))
);
-- Public can view own order history (for tracking page)
create policy "Public can view order history" on order_status_history for select using (true);

-- Add lat, lng, geofence_radius to restaurants if missing
alter table restaurants add column if not exists lat double precision;
alter table restaurants add column if not exists lng double precision;
alter table restaurants add column if not exists geofence_radius numeric(10,2) not null default 50;

-- Add updated_at to orders
alter table orders add column if not exists updated_at timestamptz not null default now();

-- Add pin column to drivers if missing (for hashed pins)
alter table drivers add column if not exists pin text not null default '';

-- Enable realtime for deliveries (if not already)
alter publication supabase_realtime add table deliveries;

-- Enable realtime for order_status_history
alter publication supabase_realtime add table order_status_history;

-- Trigger to auto-record order status changes
create or replace function record_order_status_change()
returns trigger as $$
begin
  if (TG_OP = 'INSERT') then
    insert into order_status_history(order_id, status, changed_by)
    values (NEW.id, NEW.status, 'system');
  elsif (OLD.status is distinct from NEW.status) then
    insert into order_status_history(order_id, status, changed_by)
    values (NEW.id, NEW.status, 'system');
    -- Update updated_at
    NEW.updated_at = now();
  end if;
  return NEW;
end;
$$ language plpgsql;

create trigger trg_order_status_history
  before insert or update on orders
  for each row
  execute function record_order_status_change();

-- Auto loyalty points trigger
create or replace function auto_award_loyalty_points()
returns trigger as $$
declare
  v_restaurant_id uuid;
  v_settings jsonb;
  v_rsd_per_point numeric;
  v_customer_id uuid;
  v_points int;
begin
  -- Only award when order moves to 'recepcija' (completed/picked up)
  if NEW.status = 'recepcija' and (OLD.status is distinct from 'recepcija') then
    -- Only if customer has phone
    if NEW.customer_phone is not null and NEW.customer_phone != '' then
      -- Get restaurant settings
      select settings into v_settings from restaurants where id = NEW.restaurant_id;
      v_rsd_per_point := coalesce((v_settings->>'rsdPerPoint')::numeric, 1000);

      -- Calculate points
      v_points := floor(NEW.total / v_rsd_per_point);

      if v_points > 0 then
        -- Get or create customer
        insert into customers(phone, restaurant_id, points)
        values (NEW.customer_phone, NEW.restaurant_id, 0)
        on conflict (phone, restaurant_id) do nothing;

        select id into v_customer_id from customers
        where phone = NEW.customer_phone and restaurant_id = NEW.restaurant_id;

        if v_customer_id is not null then
          -- Add loyalty event
          insert into loyalty_events(customer_id, order_id, points, type)
          values (v_customer_id, NEW.id, v_points, 'earned');

          -- Update customer points
          update customers set points = points + v_points where id = v_customer_id;
        end if;
      end if;
    end if;
  end if;

  return NEW;
end;
$$ language plpgsql;

create trigger trg_auto_loyalty_points
  after update on orders
  for each row
  execute function auto_award_loyalty_points();
