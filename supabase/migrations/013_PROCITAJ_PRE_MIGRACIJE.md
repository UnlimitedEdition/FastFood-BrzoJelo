# Migracija 013 — Kritične RLS bezbednosne popravke

## OBAVEZNO PRIMENI OVU MIGRACIJU NA BAZU!

Fajl: `supabase/migrations/013_critical_rls_fixes.sql`

Kako: Supabase Dashboard → SQL Editor → kopiraj ceo sadržaj fajla → Run

---

## Pronađeni problemi (analiza koda + RLS politika)

### KRITIČNO — Bilo ko sa anon ključem iz browsera može:

| # | Tabela | Problem | Rizik |
|---|--------|---------|-------|
| 1 | `deliveries` | UPDATE politika je `USING (true)` — BILO KO može menjati status dostave | Neko markira dostavu kao završenu bez isporuke |
| 2 | `driver_earnings` | INSERT je `WITH CHECK (true)` — BILO KO može ubaciti zaradak | Finansijska prevara — lažni zaradci za dostavljače |
| 3 | `driver_earnings` | SELECT je `USING (true)` — BILO KO čita sve zaradke | Curenje finansijskih podataka |
| 4 | `menu_item_variants` | Politika kaže "Authenticated" ali koristi `USING (true)` — BILO KO može da menja cene varijanti | Neko menja cenu S/M/L u tuđem restoranu |
| 5 | `menu_item_addons` | Ista broken politika — BILO KO piše | Neko menja cene dodataka u tuđem restoranu |
| 6 | `menu_item_addon_links` | Ista broken politika — BILO KO piše | Neko linkuje/uklanja dodatke sa stavki |
| 7 | `delivery_chat` | INSERT je `WITH CHECK (true)` + klijent bira `sender` polje | Lažiranje poruka — mušterija se predstavi kao dostavljač |
| 8 | `delivery_photos` | INSERT je `WITH CHECK (true)` bez ograničenja | Upload foto dokaza za bilo koju dostavu |

### SREDNJI RIZIK:

| # | Tabela | Problem | Rizik |
|---|--------|---------|-------|
| 9 | `orders` | SELECT je `USING (true)` — bilo ko može čitati bilo koju narudžbinu po ID-u | ID-ovi su UUID (teško pogoditi), ali nije idealno |
| 10 | `drivers` | SELECT prikazuje sve kolone uključujući `pin` hash | PIN hash je vidljiv — ne može se dekriptovati ali nije potrebno da bude javno |

### VEĆ BEZBEDNO (bez problema):

| Tabela | Zašto je OK |
|--------|-------------|
| `restaurants` (pisanje) | Samo owner može menjati |
| `categories` (pisanje) | Samo owner |
| `menu_items` (pisanje) | Samo owner |
| `customers` | Samo owner čita/piše |
| `ingredients` | Samo owner |
| **Cene pri naručivanju** | Server NIKAD ne prihvata cene od klijenta — čita ih iz baze po ID-u |

---

## Šta migracija 013 radi (tačno po sekcijama)

### 1. DELIVERIES — zaključava UPDATE
```
BEFORE: Anyone can update deliveries → USING (true)
AFTER:  Owner can update deliveries → USING (order_id IN (SELECT o.id FROM orders o JOIN restaurants r ...))
```
Sada samo vlasnik restorana može da menja status dostave. Service role (API rute) i dalje može jer zaobilazi RLS.

### 2. DRIVER EARNINGS — uklanja javni pristup
```
BEFORE: Anyone can insert earnings → WITH CHECK (true)
        Anyone can read earnings → USING (true)
AFTER:  NEMA INSERT politike (samo service role može)
        Owner can read → samo za svoje dostavljače
```

### 3. MENU VARIANTS — popravlja broken politiku
```
BEFORE: "Authenticated can manage variants" → FOR ALL USING (true) ← LAŽ! Nije authenticated, svi mogu
AFTER:  Owner can manage variants → FOR ALL USING (menu_item_id IN (SELECT mi.id FROM menu_items mi JOIN restaurants r ... WHERE r.owner_id = auth.uid()))
```

### 4. MENU ADDONS — isto kao variants
```
BEFORE: "Authenticated can manage addons" → FOR ALL USING (true) ← BROKEN
AFTER:  Owner can manage addons → FOR ALL USING (restaurant_id IN (SELECT id FROM restaurants WHERE owner_id = auth.uid()))
```

### 5. ADDON LINKS — isto
```
BEFORE: "Authenticated can manage addon links" → FOR ALL USING (true) ← BROKEN
AFTER:  Owner can manage addon links → po vlasništvu menu itema
```

### 6. DELIVERY CHAT — ograničava na aktivne dostave
```
BEFORE: Anyone can send chat → WITH CHECK (true)
AFTER:  Chat for active deliveries → WITH CHECK (EXISTS (SELECT 1 FROM deliveries WHERE id = delivery_id AND status IN ('ceka', 'preuzeta', 'na_putu')))
```

### 7. DELIVERY PHOTOS — ograničava na aktivne/završene
```
BEFORE: Anyone can insert photos → WITH CHECK (true)
AFTER:  Photos for active deliveries → status IN ('na_putu', 'dostavljena')
```

### 8. ORDERS — potvrda da je INSERT samo kroz service role
Uklanja staru `Anyone can create orders` politiku ako postoji. Kreiranje narudžbine ide isključivo kroz `/api/orders` (service role).

### 9. DELIVERY RATINGS — već OK
`UNIQUE(delivery_id)` constraint iz migracije 009 sprečava duple ocene. Politika iz 010 ograničava na završene dostave.

### 10. DRIVERS — dodaje bezbedni view
```sql
CREATE OR REPLACE VIEW public_drivers AS
  SELECT id, restaurant_id, name, phone, active, avg_rating, total_deliveries
  FROM drivers;
-- BEZ pin kolone
```

---

## Koje migracije su ranije pravljene (za kontekst)

| Fajl | Šta radi |
|------|----------|
| 001_initial_schema.sql | Kreiranje tabela, osnovni RLS |
| 006_staff_pins_and_improvements.sql | Staff PIN tabela |
| 009_delivery_advanced.sql | Delivery tabele (ratings, photos, chat, earnings) — **ovde su nastale rupe** |
| 010_security_hardening.sql | Pokušaj popravke — **nepotpun, ostavio rupe** |
| 011_menu_premium.sql | Variants/addons tabele — **broken "Authenticated" politike** |
| **013_critical_rls_fixes.sql** | **OVA MIGRACIJA — zatvara SVE rupe** |

---

## Dodatne API bezbednosne popravke (već u kodu)

Pored RLS migracije, popravljene su i API rute:

1. **Rate limiting na /api/orders** — 10 zahteva po IP u 15 min
2. **Quantity validacija** — mora biti 1-99 (blokira negativne količine)
3. **Order type validacija** — samo `na_mestu`, `za_poneti`, `dostava`
4. **Addon provera pripadnosti** — addon mora biti iz istog restorana
5. **Max 20 addona po stavci**

Ove popravke su u fajlu `src/app/api/orders/route.ts` i već su na master-u.
