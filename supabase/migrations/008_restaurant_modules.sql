-- Restaurant modules: feature gating per restaurant
-- System Admin toggles which features each restaurant can use

CREATE TABLE IF NOT EXISTS restaurant_modules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  module_key TEXT NOT NULL,
  enabled BOOLEAN DEFAULT TRUE,
  enabled_at TIMESTAMPTZ DEFAULT NOW(),
  enabled_by UUID REFERENCES auth.users(id),
  UNIQUE(restaurant_id, module_key)
);

-- Index for fast lookups
CREATE INDEX idx_restaurant_modules_restaurant ON restaurant_modules(restaurant_id);
CREATE INDEX idx_restaurant_modules_key ON restaurant_modules(module_key);

-- RLS: System admins can manage, restaurant owners can read their own
ALTER TABLE restaurant_modules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "System admins can manage all modules"
  ON restaurant_modules FOR ALL
  USING (
    EXISTS (SELECT 1 FROM system_admins WHERE user_id = auth.uid())
  );

CREATE POLICY "Restaurant owners can read own modules"
  ON restaurant_modules FOR SELECT
  USING (
    restaurant_id IN (
      SELECT id FROM restaurants WHERE owner_id = auth.uid()
    )
  );

-- Allow anon/authenticated to read modules (needed for feature checks on public pages)
CREATE POLICY "Anyone can read enabled modules"
  ON restaurant_modules FOR SELECT
  USING (enabled = TRUE);
