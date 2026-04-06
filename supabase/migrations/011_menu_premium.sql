-- Premium menu fields
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS allergens TEXT[] DEFAULT '{}';
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS dietary_tags TEXT[] DEFAULT '{}';
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS calories INT;
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS prep_time INT;
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS spice_level INT DEFAULT 0;
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS badges TEXT[] DEFAULT '{}';

-- Menu item variants (S/M/L with different prices)
CREATE TABLE IF NOT EXISTS menu_item_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_item_id UUID NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price NUMERIC(10,2) NOT NULL,
  sort_order INT DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_variants_item ON menu_item_variants(menu_item_id);
ALTER TABLE menu_item_variants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read variants" ON menu_item_variants FOR SELECT USING (true);
CREATE POLICY "Authenticated can manage variants" ON menu_item_variants FOR ALL USING (true);

-- Menu add-ons (extras with prices)
CREATE TABLE IF NOT EXISTS menu_item_addons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price NUMERIC(10,2) NOT NULL DEFAULT 0,
  available BOOLEAN DEFAULT TRUE,
  sort_order INT DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_addons_restaurant ON menu_item_addons(restaurant_id);
ALTER TABLE menu_item_addons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read addons" ON menu_item_addons FOR SELECT USING (true);
CREATE POLICY "Authenticated can manage addons" ON menu_item_addons FOR ALL USING (true);

-- Link addons to items
CREATE TABLE IF NOT EXISTS menu_item_addon_links (
  menu_item_id UUID NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  addon_id UUID NOT NULL REFERENCES menu_item_addons(id) ON DELETE CASCADE,
  PRIMARY KEY (menu_item_id, addon_id)
);

ALTER TABLE menu_item_addon_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read addon links" ON menu_item_addon_links FOR SELECT USING (true);
CREATE POLICY "Authenticated can manage addon links" ON menu_item_addon_links FOR ALL USING (true);
