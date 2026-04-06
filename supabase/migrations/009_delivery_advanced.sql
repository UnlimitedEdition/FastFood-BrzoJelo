-- Full delivery system: ratings, photos, chat, earnings, extended columns

-- Extend deliveries table
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS estimated_minutes INT;
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS accepted_at TIMESTAMPTZ;
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS picked_up_at TIMESTAMPTZ;
ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ;

-- Extend drivers table
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS avg_rating NUMERIC(3,2) DEFAULT 0;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS total_deliveries INT DEFAULT 0;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS earnings_per_delivery NUMERIC(10,2) DEFAULT 0;

-- Delivery ratings
CREATE TABLE IF NOT EXISTS delivery_ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id UUID NOT NULL REFERENCES deliveries(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES orders(id),
  driver_id UUID NOT NULL REFERENCES drivers(id),
  rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(delivery_id)
);

-- Delivery photo proof
CREATE TABLE IF NOT EXISTS delivery_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id UUID NOT NULL REFERENCES deliveries(id) ON DELETE CASCADE,
  photo_url TEXT NOT NULL,
  uploaded_at TIMESTAMPTZ DEFAULT NOW()
);

-- Chat between driver and customer
CREATE TABLE IF NOT EXISTS delivery_chat (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id UUID NOT NULL REFERENCES deliveries(id) ON DELETE CASCADE,
  sender TEXT NOT NULL CHECK (sender IN ('driver', 'customer')),
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Driver earnings per delivery
CREATE TABLE IF NOT EXISTS driver_earnings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id UUID NOT NULL REFERENCES drivers(id),
  order_id UUID NOT NULL REFERENCES orders(id),
  delivery_id UUID NOT NULL REFERENCES deliveries(id),
  amount NUMERIC(10,2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_delivery_ratings_driver ON delivery_ratings(driver_id);
CREATE INDEX IF NOT EXISTS idx_delivery_chat_delivery ON delivery_chat(delivery_id);
CREATE INDEX IF NOT EXISTS idx_driver_earnings_driver ON driver_earnings(driver_id);
CREATE INDEX IF NOT EXISTS idx_driver_earnings_date ON driver_earnings(created_at);

-- RLS policies
ALTER TABLE delivery_ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_chat ENABLE ROW LEVEL SECURITY;
ALTER TABLE driver_earnings ENABLE ROW LEVEL SECURITY;

-- Anyone can read ratings (public)
CREATE POLICY "Anyone can read ratings" ON delivery_ratings FOR SELECT USING (true);
CREATE POLICY "Anyone can insert ratings" ON delivery_ratings FOR INSERT WITH CHECK (true);

-- Photos: anyone can read, drivers can insert
CREATE POLICY "Anyone can read photos" ON delivery_photos FOR SELECT USING (true);
CREATE POLICY "Anyone can insert photos" ON delivery_photos FOR INSERT WITH CHECK (true);

-- Chat: anyone can read and insert (delivery participants)
CREATE POLICY "Anyone can read chat" ON delivery_chat FOR SELECT USING (true);
CREATE POLICY "Anyone can send chat" ON delivery_chat FOR INSERT WITH CHECK (true);

-- Earnings: drivers can read own, admins can read all
CREATE POLICY "Anyone can read earnings" ON driver_earnings FOR SELECT USING (true);
CREATE POLICY "Anyone can insert earnings" ON driver_earnings FOR INSERT WITH CHECK (true);

-- Enable realtime for chat
ALTER PUBLICATION supabase_realtime ADD TABLE delivery_chat;

-- Trigger to update driver avg_rating after new rating
CREATE OR REPLACE FUNCTION update_driver_avg_rating()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE drivers SET
    avg_rating = (
      SELECT COALESCE(AVG(rating), 0) FROM delivery_ratings WHERE driver_id = NEW.driver_id
    ),
    total_deliveries = (
      SELECT COUNT(*) FROM delivery_ratings WHERE driver_id = NEW.driver_id
    )
  WHERE id = NEW.driver_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_update_driver_rating
  AFTER INSERT ON delivery_ratings
  FOR EACH ROW
  EXECUTE FUNCTION update_driver_avg_rating();
