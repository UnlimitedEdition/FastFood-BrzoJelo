-- Analytics views for dashboard

-- Daily revenue summary
create or replace view daily_revenue as
select
  restaurant_id,
  date_trunc('day', created_at)::date as day,
  count(*) as order_count,
  sum(total) as revenue,
  avg(total) as avg_order_value
from orders
where status != 'otkazana'
group by restaurant_id, date_trunc('day', created_at)::date;

-- Hourly order distribution (for heatmap)
create or replace view hourly_orders as
select
  restaurant_id,
  extract(dow from created_at)::int as day_of_week,
  extract(hour from created_at)::int as hour,
  count(*) as order_count,
  sum(total) as revenue
from orders
where status != 'otkazana'
group by restaurant_id, extract(dow from created_at), extract(hour from created_at);

-- Top selling items
create or replace view top_items as
select
  mi.restaurant_id,
  mi.id as menu_item_id,
  mi.name as item_name,
  mi.price,
  sum(oi.quantity) as total_sold,
  sum(oi.quantity * oi.price) as total_revenue
from order_items oi
join menu_items mi on mi.id = oi.menu_item_id
join orders o on o.id = oi.order_id
where o.status != 'otkazana'
group by mi.restaurant_id, mi.id, mi.name, mi.price;

-- Order status summary (for live dashboard)
create or replace view order_status_summary as
select
  restaurant_id,
  status,
  count(*) as count,
  date_trunc('day', created_at)::date as day
from orders
group by restaurant_id, status, date_trunc('day', created_at)::date;
