-- Push notification subscriptions for PWA
create table push_subscriptions (
  id uuid primary key default uuid_generate_v4(),
  endpoint text unique not null,
  keys_p256dh text not null,
  keys_auth text not null,
  role text not null check (role in ('kitchen', 'driver', 'orders', 'customer')),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  driver_id uuid references drivers(id) on delete set null,
  order_id uuid references orders(id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index idx_push_subs_restaurant on push_subscriptions(restaurant_id);
create index idx_push_subs_role on push_subscriptions(role);
create index idx_push_subs_active on push_subscriptions(active) where active = true;

alter table push_subscriptions enable row level security;

create policy "Anyone can subscribe" on push_subscriptions for insert with check (true);
create policy "Anyone can read own subscription" on push_subscriptions for select using (true);
create policy "Anyone can update own subscription" on push_subscriptions for update using (true);
create policy "Anyone can delete own subscription" on push_subscriptions for delete using (true);

alter publication supabase_realtime add table deliveries;
