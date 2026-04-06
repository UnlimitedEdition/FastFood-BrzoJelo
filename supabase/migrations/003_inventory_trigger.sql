-- Auto-deduct ingredients when order is confirmed (status changes to 'priprema')
-- and auto-disable menu items when ingredient runs out

create or replace function deduct_ingredients()
returns trigger as $$
declare
  oi record;
  ing record;
begin
  -- Only trigger when status changes to 'priprema'
  if NEW.status = 'priprema' and OLD.status = 'nova' then
    -- For each order item
    for oi in
      select oi.menu_item_id, oi.quantity
      from order_items oi
      where oi.order_id = NEW.id
    loop
      -- Deduct each ingredient
      for ing in
        select ii.ingredient_id, ii.quantity_used
        from item_ingredients ii
        where ii.menu_item_id = oi.menu_item_id
      loop
        update ingredients
        set quantity = greatest(0, quantity - (ing.quantity_used * oi.quantity))
        where id = ing.ingredient_id;
      end loop;
    end loop;

    -- Auto-disable menu items with insufficient ingredients
    update menu_items mi
    set available = false
    where mi.restaurant_id = NEW.restaurant_id
      and mi.available = true
      and exists (
        select 1
        from item_ingredients ii
        join ingredients i on i.id = ii.ingredient_id
        where ii.menu_item_id = mi.id
          and i.quantity < ii.quantity_used
      );
  end if;

  return NEW;
end;
$$ language plpgsql security definer;

create trigger trg_deduct_ingredients
  after update on orders
  for each row
  execute function deduct_ingredients();
