-- ============================================================
-- BrzoJelo Demo Restoran — Seed Script
-- Pokreni u Supabase Dashboard → SQL Editor
-- ============================================================

-- ============================================================
-- NAJLAKSI NACIN: Kreiraj korisnika kroz Supabase Dashboard!
-- Idi na Authentication → Users → Add User → Email
-- Email: test@test.com | Password: test123
-- Čekiraj "Auto Confirm User"
-- PA ONDA POKRENI OSTATAK OVOG SKRIPTA (od linije "DO $$")
-- ============================================================
--
-- AKO IPAK HOCES PREKO SQL-a, ovo radi:
DO $create_user$
DECLARE
  v_uid UUID := gen_random_uuid();
BEGIN
  -- Proveri da li vec postoji
  IF EXISTS (SELECT 1 FROM auth.users WHERE email = 'test@test.com') THEN
    RAISE NOTICE 'Korisnik test@test.com vec postoji, preskace se kreiranje.';
    RETURN;
  END IF;

  INSERT INTO auth.users (
    id, instance_id, email, encrypted_password, email_confirmed_at,
    created_at, updated_at, confirmation_token, recovery_token,
    raw_app_meta_data, raw_user_meta_data, aud, role, is_super_admin
  ) VALUES (
    v_uid,
    '00000000-0000-0000-0000-000000000000',
    'test@test.com',
    crypt('test123', gen_salt('bf')),
    NOW(), NOW(), NOW(), '', '',
    '{"provider":"email","providers":["email"]}',
    '{"name":"Demo Vlasnik"}',
    'authenticated',
    'authenticated',
    false
  );

  -- Supabase ZAHTEVA identities red — bez njega login NE RADI
  INSERT INTO auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) VALUES (
    v_uid,
    v_uid,
    'test@test.com',
    jsonb_build_object('sub', v_uid::text, 'email', 'test@test.com', 'email_verified', true, 'phone_verified', false),
    'email',
    NOW(), NOW(), NOW()
  );

  RAISE NOTICE 'Korisnik test@test.com kreiran sa ID: %', v_uid;
END $create_user$;

-- Dohvati user ID
DO $$
DECLARE
  v_user_id UUID;
  v_restaurant_id UUID;
  v_cat_burgeri UUID;
  v_cat_pice UUID;
  v_cat_pomfrit UUID;
  v_cat_deserti UUID;
  v_item1 UUID;
  v_item2 UUID;
  v_item3 UUID;
  v_item4 UUID;
  v_item5 UUID;
  v_item6 UUID;
  v_item7 UUID;
  v_item8 UUID;
  v_addon1 UUID;
  v_addon2 UUID;
  v_addon3 UUID;
  v_addon4 UUID;
BEGIN
  SELECT id INTO v_user_id FROM auth.users WHERE email = 'test@test.com';

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Korisnik test@test.com nije kreiran!';
  END IF;

  -- 2. Kreiraj restoran
  INSERT INTO restaurants (id, name, slug, address, phone, owner_id, lat, lng, geofence_radius, settings)
  VALUES (
    gen_random_uuid(),
    'Burger Kuća Demo',
    'burger-kuca-demo',
    'Knez Mihailova 25, Beograd',
    '+381 11 234 5678',
    v_user_id,
    44.8176,
    20.4633,
    50,
    '{"tableCount": 15, "minDeliveryOrder": 500, "deliveryRadius": 10}'::jsonb
  )
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_restaurant_id;

  -- Ako restoran vec postoji, dohvati ID
  IF v_restaurant_id IS NULL THEN
    SELECT id INTO v_restaurant_id FROM restaurants WHERE slug = 'burger-kuca-demo';
  END IF;

  -- 3. Ukljuci module
  INSERT INTO restaurant_modules (restaurant_id, module_key, enabled, enabled_at, enabled_by) VALUES
    (v_restaurant_id, 'menu_details', true, NOW(), v_user_id),
    (v_restaurant_id, 'menu_variants', true, NOW(), v_user_id),
    (v_restaurant_id, 'menu_addons', true, NOW(), v_user_id),
    (v_restaurant_id, 'analytics', true, NOW(), v_user_id),
    (v_restaurant_id, 'delivery_basic', true, NOW(), v_user_id),
    (v_restaurant_id, 'staff_management', true, NOW(), v_user_id),
    (v_restaurant_id, 'inventory', true, NOW(), v_user_id)
  ON CONFLICT (restaurant_id, module_key) DO UPDATE SET enabled = true;

  -- 4. Kategorije
  v_cat_burgeri := gen_random_uuid();
  v_cat_pomfrit := gen_random_uuid();
  v_cat_pice := gen_random_uuid();
  v_cat_deserti := gen_random_uuid();

  INSERT INTO categories (id, restaurant_id, name, sort_order) VALUES
    (v_cat_burgeri, v_restaurant_id, 'Burgeri', 0),
    (v_cat_pomfrit, v_restaurant_id, 'Pomfrit & Prilozi', 1),
    (v_cat_pice, v_restaurant_id, 'Pića', 2),
    (v_cat_deserti, v_restaurant_id, 'Deserti', 3)
  ON CONFLICT DO NOTHING;

  -- 5. Stavke menija — Burgeri
  v_item1 := gen_random_uuid();
  v_item2 := gen_random_uuid();
  v_item3 := gen_random_uuid();
  v_item4 := gen_random_uuid();

  INSERT INTO menu_items (id, category_id, restaurant_id, name, description, price, available, sort_order, allergens, dietary_tags, calories, prep_time, spice_level, badges) VALUES
    (v_item1, v_cat_burgeri, v_restaurant_id,
     'Classic Burger', 'Sočan burger sa svežim povrćem, cheddar sirom i domaćim sosom',
     590, true, 0,
     ARRAY['gluten', 'dairy', 'eggs'], ARRAY[]::text[], 650, 12, 0, ARRAY['popular']),

    (v_item2, v_cat_burgeri, v_restaurant_id,
     'Cheese Deluxe', 'Dupli cheddar, karamelizovan luk, slanina, BBQ sos',
     750, true, 1,
     ARRAY['gluten', 'dairy', 'eggs'], ARRAY[]::text[], 920, 15, 1, ARRAY['chef_special']),

    (v_item3, v_cat_burgeri, v_restaurant_id,
     'Veggie Burger', 'Sočna biljkana pljeskavica sa avokado kremom i rukolom',
     550, true, 2,
     ARRAY['gluten', 'soy'], ARRAY['vegetarian'], 480, 12, 0, ARRAY['new']),

    (v_item4, v_cat_burgeri, v_restaurant_id,
     'Spicy Inferno', 'Ljuti burger sa habanero sosom, jalapeño papričicama i pepper jack sirom',
     690, true, 3,
     ARRAY['gluten', 'dairy', 'eggs'], ARRAY[]::text[], 720, 15, 3, ARRAY['spicy']);

  -- Stavke — Pomfrit
  v_item5 := gen_random_uuid();
  v_item6 := gen_random_uuid();

  INSERT INTO menu_items (id, category_id, restaurant_id, name, description, price, available, sort_order, allergens, dietary_tags, calories, prep_time, spice_level, badges) VALUES
    (v_item5, v_cat_pomfrit, v_restaurant_id,
     'Pomfrit', 'Hrskavi pomfrit sa morem soli',
     250, true, 0,
     ARRAY['gluten'], ARRAY['vegan'], 380, 8, 0, ARRAY[]::text[]),

    (v_item6, v_cat_pomfrit, v_restaurant_id,
     'Loaded Fries', 'Pomfrit sa cheddarom, slaninom i kiselom pavlakom',
     390, true, 1,
     ARRAY['gluten', 'dairy'], ARRAY[]::text[], 620, 10, 0, ARRAY['popular']);

  -- Stavke — Pića
  v_item7 := gen_random_uuid();

  INSERT INTO menu_items (id, category_id, restaurant_id, name, description, price, available, sort_order, allergens, dietary_tags, calories, prep_time, spice_level, badges) VALUES
    (v_item7, v_cat_pice, v_restaurant_id,
     'Coca-Cola', 'Osvežavajuće piće 0.5L',
     180, true, 0,
     ARRAY[]::text[], ARRAY['vegan'], 210, 1, 0, ARRAY[]::text[]);

  -- Stavke — Deserti
  v_item8 := gen_random_uuid();

  INSERT INTO menu_items (id, category_id, restaurant_id, name, description, price, available, sort_order, allergens, dietary_tags, calories, prep_time, spice_level, badges) VALUES
    (v_item8, v_cat_deserti, v_restaurant_id,
     'Čokoladni Lava Cake', 'Topla čokoladna tortička sa tečnim centrom i kuglom sladoleda',
     350, true, 0,
     ARRAY['gluten', 'dairy', 'eggs'], ARRAY[]::text[], 520, 10, 0, ARRAY['new', 'chef_special']);

  -- 6. Varijante (veličine) za pomfrit
  INSERT INTO menu_item_variants (menu_item_id, name, price, sort_order) VALUES
    (v_item5, 'Mala', 190, 0),
    (v_item5, 'Srednja', 250, 1),
    (v_item5, 'Velika', 320, 2);

  -- Varijante za Coca-Cola
  INSERT INTO menu_item_variants (menu_item_id, name, price, sort_order) VALUES
    (v_item7, '0.33L', 150, 0),
    (v_item7, '0.5L', 180, 1),
    (v_item7, '1L', 280, 2);

  -- 7. Dodaci (addons) — za ceo restoran
  v_addon1 := gen_random_uuid();
  v_addon2 := gen_random_uuid();
  v_addon3 := gen_random_uuid();
  v_addon4 := gen_random_uuid();

  INSERT INTO menu_item_addons (id, restaurant_id, name, price, available, sort_order) VALUES
    (v_addon1, v_restaurant_id, 'Ekstra sir', 80, true, 0),
    (v_addon2, v_restaurant_id, 'Slanina', 100, true, 1),
    (v_addon3, v_restaurant_id, 'Ljuti sos', 50, true, 2),
    (v_addon4, v_restaurant_id, 'Ekstra pljeskavica', 200, true, 3);

  -- Linkuj addone sa burgerima
  INSERT INTO menu_item_addon_links (menu_item_id, addon_id) VALUES
    (v_item1, v_addon1), (v_item1, v_addon2), (v_item1, v_addon3), (v_item1, v_addon4),
    (v_item2, v_addon1), (v_item2, v_addon2), (v_item2, v_addon3), (v_item2, v_addon4),
    (v_item3, v_addon1), (v_item3, v_addon3),
    (v_item4, v_addon1), (v_item4, v_addon2), (v_item4, v_addon3), (v_item4, v_addon4),
    (v_item6, v_addon1), (v_item6, v_addon2);

  RAISE NOTICE '✅ Demo restoran kreiran! Slug: burger-kuca-demo | Login: test@test.com / test123';
END $$;
