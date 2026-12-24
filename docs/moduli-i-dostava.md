# Design: Modularni sistem pretplata + Full Delivery

## Kontekst

BrzoJelo je softver za restorane u malim mestima gde Glovo/Wolt ne pokrivaju. Restoran dobija svoj kompletan sistem — svoji vozaci, svoje musterije, svoj brend. System Admin (mi) definisemo koje funkcionalnosti restoran koristi. Sve funkcije su ugradene i funkcionalne, ali vidljivost zavisi od toga sta je System Admin ukljucio za dati restoran.

Dva nezavisna sistema se grade redom:
1. **Sistem modula** (feature gating) — pravi se PRVO
2. **Full delivery** — nadogradjuje postojeci flow, pravi se DRUGO

---

## SISTEM 1: Modularni feature gating

### Princip

- Sve funkcije su uvek ugradene u kod i rade
- System Admin toggle-uje module po restoranu
- Vlasnik restorana NIKAD ne vidi ono sto mu nije ukljuceno — rute, linkovi i opcije potpuno nestaju
- Naplata je offline (dogovor/faktura), nema billing-a u aplikaciji

### Nova tabela: `restaurant_modules`

```sql
CREATE TABLE restaurant_modules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  module_key TEXT NOT NULL,
  enabled BOOLEAN DEFAULT TRUE,
  enabled_at TIMESTAMPTZ DEFAULT NOW(),
  enabled_by UUID REFERENCES auth.users(id),
  UNIQUE(restaurant_id, module_key)
);
```

### Definisani moduli

| Kljuc | Naziv | Sta kontrolise |
|-------|-------|----------------|
| `delivery_basic` | Dostava osnovna | /driver ruta, "Dostava" opcija pri narucivanju, driver login, GPS pracenje, pickup panel "predato vozacu" dugme |
| `delivery_advanced` | Dostava napredna | Mapa za musteriju, ETA, chat vozac-musterija, ocene, foto dokaz. Zahteva `delivery_basic` |
| `analytics` | Analitika | /admin/analytics stranica |
| `marketing` | Marketing | /admin/marketing, SMS/Viber kampanje |
| `inventory` | Inventar | /admin/inventory, pracenje zaliha |
| `loyalty` | Loyalty program | Poeni, nagrade, customer tracking |
| `multi_station` | Visestruke stanice | /station rute, konfiguracija 1-4 monitora u podesavanjima |
| `staff_management` | Osoblje & Audit | /admin/staff, /admin/audit, PIN sistem za kuhinja/recepcija |

### Uvek besplatno (ne gate-uje se)

- Meni prikaz i uredjivanje (`/admin/menu`)
- QR kodovi (`/admin/qr`)
- Narucivanje na mestu i za poneti (`/r/[slug]`, `/r/[slug]/checkout`)
- Pregled narudzbina (`/orders`)
- Kuhinjski ekran (`/kitchen`)
- Recepcija/pickup (`/admin/pickup`) — ali bez "predato vozacu" dugmeta ako `delivery_basic` nije aktivan
- Osnovna podesavanja (`/admin/settings`)
- Admin login

### Hook: `useModules`

```typescript
function useModules(restaurantId: string): {
  modules: string[];        // lista ukljucenih module_key
  hasModule: (key: string) => boolean;
  loading: boolean;
}
```

- Koristi ga navigacija (admin-nav.tsx) da sakrije linkove
- Koristi ga svaka stranica da proveri pristup
- Koristi ga checkout da sakrije "Dostava" opciju
- Koristi ga pickup panel da sakrije "Predato vozacu" dugme

### Gate mehanizam

- **Navigacija**: admin-nav.tsx filtrira MORE_NAV i PRIMARY_NAV prema ukljucenim modulima
- **Stranice**: Svaka gate-ovana stranica na pocetku proverava `hasModule("kljuc")`. Ako nema, renderuje praznu stranicu ili redirect na /admin/menu (ne error poruku — vlasnik ne treba da zna da nesto postoji)
- **Checkout**: "Dostava" tip narudzbine se ne prikazuje ako `delivery_basic` nije aktivan
- **Middleware**: Ne menja se — gate je na UI nivou

### System Admin UI

Postojeca stranica `/system-admin/restaurants` se prosiruje:
- Klik na restoran otvara detalje
- Checkboxes za svaki modul sa toggle-om
- Prikaz: enabled/disabled status, ko je ukljucio, kada
- Mogucnost bulk toggle-a (ukljuci sve / iskljuci sve)

---

## SISTEM 2: Full Delivery

### Preduslovi
- `delivery_basic` modul mora biti aktivan za osnovnu dostavu
- `delivery_advanced` modul mora biti aktivan za napredne funkcije (mapa, ETA, chat, ocene, foto)

### Nove tabele

```sql
-- Ocene dostave
CREATE TABLE delivery_ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id UUID NOT NULL REFERENCES deliveries(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES orders(id),
  driver_id UUID NOT NULL REFERENCES drivers(id),
  rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(delivery_id)  -- jedna ocena po dostavi
);

-- Foto dokaz dostave
CREATE TABLE delivery_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id UUID NOT NULL REFERENCES deliveries(id) ON DELETE CASCADE,
  photo_url TEXT NOT NULL,
  uploaded_at TIMESTAMPTZ DEFAULT NOW()
);

-- Chat izmedju vozaca i musterije
CREATE TABLE delivery_chat (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id UUID NOT NULL REFERENCES deliveries(id) ON DELETE CASCADE,
  sender TEXT NOT NULL CHECK (sender IN ('driver', 'customer')),
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Zarada vozaca
CREATE TABLE driver_earnings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id UUID NOT NULL REFERENCES drivers(id),
  order_id UUID NOT NULL REFERENCES orders(id),
  delivery_id UUID NOT NULL REFERENCES deliveries(id),
  amount NUMERIC(10,2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### Izmene postojecih tabela

```sql
-- Dodati u deliveries tabelu:
ALTER TABLE deliveries ADD COLUMN estimated_minutes INT;
ALTER TABLE deliveries ADD COLUMN accepted_at TIMESTAMPTZ;
ALTER TABLE deliveries ADD COLUMN picked_up_at TIMESTAMPTZ;
ALTER TABLE deliveries ADD COLUMN delivered_at TIMESTAMPTZ;

-- Dodati u drivers tabelu:
ALTER TABLE drivers ADD COLUMN avg_rating NUMERIC(3,2) DEFAULT 0;
ALTER TABLE drivers ADD COLUMN total_deliveries INT DEFAULT 0;
ALTER TABLE drivers ADD COLUMN earnings_per_delivery NUMERIC(10,2) DEFAULT 0;
```

### 2.1 Musterija — tracking stranica (`/track/{orderId}`)

**Trenutno**: Tekstualni status timeline.

**Novo (delivery_basic)**:
- Bez promena — tekstualni status ostaje

**Novo (delivery_advanced)**:
- Leaflet mapa sa GPS pozicijom vozaca u realnom vremenu (azuriranje svakih 5s via Supabase realtime)
- Marker za restoran (fiksna pozicija) i marker za musteriju (delivery adresa)
- Animirana linija rute vozac → musterija
- ETA prikaz: "Vozac je ~X minuta od vas" (racuna se iz Haversine distance / 30 km/h)
- ETA se azurira svakih 30 sekundi sa novom GPS pozicijom
- Chat prozor sa vozacem (Supabase realtime na `delivery_chat` tabeli)
- Nakon dostave: modal za ocenu vozaca (1-5 zvezdica + opcioni komentar)

**Biblioteke**: `leaflet`, `react-leaflet` (OpenStreetMap tiles, besplatno)

### 2.2 Vozac — driver panel

**Trenutno**: Preuzmi → kreni → dostavljeno.

**Novo (delivery_basic)**: Bez promena — postojeci flow ostaje.

**Novo (delivery_advanced)**:

#### Prihvati/Odbij dostavu
- Kad se narudzba dodeli vozacu, prikazuje se modal: "Nova dostava!" sa adresom, brojem stavki, ukupnom cenom
- Tajmer 60 sekundi za odgovor
- "Prihvati" → delivery.status ostaje, vozac preuzima
- "Odbij" → delivery.driver_id se resetuje na null, dostava ide nazad u pool
- Ako tajmer istekne → automatski odbij

#### Mapa sa rutom
- Leaflet mapa u driver panelu
- Prikazuje: pozicija vozaca (GPS), pozicija musterije (delivery adresa), pozicija restorana
- Dugme "Otvori u Google Maps" za navigaciju (deep link)

#### Chat sa musterijom
- Chat prozor u driver panelu
- Supabase realtime na `delivery_chat` tabeli
- Vozac vidi broj neprocitanih poruka kao badge

#### Foto dokaz dostave
- Pre klika na "Dostavljeno", vozac MORA da slika paket/vrata
- Koristi `navigator.mediaDevices.getUserMedia()` za pristup kameri
- Slika se upload-uje u Supabase Storage bucket `delivery-photos`
- URL se cuva u `delivery_photos` tabeli
- Tek nakon uspesnog upload-a, dugme "Dostavljeno" postaje aktivno

#### Dashboard zarade
- Nova stranica/tab u driver panelu
- Prikaz: danas / ova nedelja / ovaj mesec
- Lista dostava sa zaradom po svakoj
- Prosecna ocena vozaca
- Ukupan broj dostava

### 2.3 ETA racunanje

Jednostavno i pouzdano:
```
distanca = haversine(vozac_lat, vozac_lng, musterija_lat, musterija_lng)
eta_minuta = Math.ceil(distanca / 0.5)  // 30 km/h = 0.5 km/min
```
- Koristi postojeci `haversine` iz `src/lib/geofence.ts`
- Azurira se kad se promeni GPS pozicija vozaca
- Minimalni ETA: 2 minuta (ne prikazuje "0 min")
- Prikazuje se samo kada je delivery status "na_putu"

### 2.4 Push notifikacije

Dovrsiti postojecu infrastrukturu (`src/lib/notifications.ts`, `push_subscriptions` tabela, `supabase/functions/send-push`):

**Za vozaca:**
- "Nova dostava ceka!" — kad narudzbina postane `gotova` i delivery nema driver_id
- "Narudzbina spremna za preuzimanje!" — kad narudzbina postane `gotova` a vozac je vec dodeljen
- "Nova poruka od musterije" — kad stigne chat poruka

**Za musteriju:**
- "Vas vozac je preuzeo narudzbinu!" — delivery status → `preuzeta`
- "Vozac je krenuo ka vama!" — delivery status → `na_putu`
- "Narudzbina je dostavljena!" — delivery status → `dostavljena`
- "Nova poruka od vozaca" — kad stigne chat poruka

### 2.5 Ocene i rejting

- Musterija ocenjuje vozaca (1-5) nakon dostave na tracking stranici
- Prosecna ocena se azurira na `drivers.avg_rating` (trigger ili app-level)
- Admin vidi ocene u `/admin/drivers` stranici
- Vozac vidi svoju prosecnu ocenu u earnings dashboard-u

### 2.6 Admin pregled dostava

Postojeci admin pregled se prosiruje:
- `/admin/drivers` stranica dobija: prosecna ocena, broj dostava, zarada po vozacu
- Pregled foto dokaza dostave (klik na dostavu → vidi sliku)
- Chat historija za svaku dostavu

---

## Redosled implementacije

1. **Sistem modula** (feature gating) — ~15 fajlova
   - Migracija za `restaurant_modules` tabelu
   - `useModules` hook
   - System Admin UI za toggle module
   - Gate-ovanje navigacije i stranica
   
2. **Full delivery — osnova** — ~10 fajlova
   - Migracije za nove tabele
   - Prihvati/odbij dostavu (tajmer)
   - Foto dokaz dostave (kamera + Supabase Storage)
   - Driver earnings tabela i osnovni prikaz

3. **Full delivery — mapa i ETA** — ~5 fajlova
   - Leaflet integracija
   - Tracking stranica sa mapom
   - ETA racunanje i prikaz
   - Driver panel mapa sa rutom

4. **Full delivery — chat** — ~5 fajlova
   - `delivery_chat` tabela
   - Chat komponenta (reusable za vozaca i musteriju)
   - Supabase realtime subscription
   - Neprocitane poruke badge

5. **Full delivery — ocene i notifikacije** — ~8 fajlova
   - Rating komponenta i tabela
   - Push notifikacije (webhook kompletiranje)
   - Driver earnings dashboard
   - Admin pregled ocena i foto dokaza

---

## Tehnicke odluke

| Odluka | Izbor | Razlog |
|--------|-------|--------|
| Mapa | OpenStreetMap + Leaflet | Besplatno, dobra pokrivenost Srbije |
| Realtime | Supabase Realtime (vec koristimo) | Nema novih zavisnosti |
| Foto upload | Supabase Storage | Vec u stack-u |
| Chat | Supabase Realtime + tabela | Jednostavno, nema potrebe za Socket.io |
| ETA | Haversine / 30 km/h | Jednostavno, dovoljno precizno za mala mesta |
| Push | Web Push API (vec infrastruktura) | Kompletirati postojeci kod |
| Feature gate | UI-level (hook + navigacija) | Jednostavno, ne zahteva middleware promene |
| Naplata | Offline (van sistema) | System Admin rucno toggle-uje |

---

## Fajlovi koji se menjaju/kreiraju (procena)

### Sistem modula (~15 fajlova)
- Nova migracija: `008_restaurant_modules.sql`
- Novi hook: `src/hooks/use-modules.ts`
- Novi tipovi: dodaci u `src/lib/types/database.ts`
- Izmena: `src/components/admin-nav.tsx` (gate navigacije)
- Izmena: `src/app/(staff)/system-admin/restaurants/page.tsx` (modul checkboxes)
- Izmena: svaka gate-ovana stranica (analytics, marketing, inventory, itd.)
- Izmena: checkout page (sakrij "Dostava" opciju)
- Izmena: pickup panel (sakrij "Predato vozacu")

### Full delivery (~28 fajlova)
- Nove migracije: `009_delivery_advanced.sql`
- Nove komponente: `delivery-map.tsx`, `delivery-chat.tsx`, `delivery-rating.tsx`, `delivery-photo.tsx`, `driver-earnings.tsx`
- Izmena: `src/app/(customer)/track/[orderId]/page.tsx` (mapa, chat, ocena)
- Izmena: `src/components/station/driver-panel.tsx` (prihvati/odbij, mapa, chat, foto)
- Izmena: `src/app/(staff)/admin/drivers/page.tsx` (ocene, zarada)
- Nove biblioteke: `leaflet`, `react-leaflet`
- Push webhook kompletiranje: `supabase/functions/send-push/index.ts`
