import Link from "next/link";
import {
  QrCode, UtensilsCrossed, ShoppingCart, Bell, ChefHat, BarChart3,
  Truck, Package, Megaphone, Trophy, Monitor, Shield, Smartphone,
  Moon, Puzzle, MapPin, MessageCircle, Star, Camera, Clock,
  Navigation, Users, Settings, Store, Zap, ArrowRight, Check,
  ClipboardList, Layers, PlusCircle, Mail, Phone,
} from "lucide-react";
import { LandingNav, AnimateOnScroll } from "@/components/landing/landing-client";
import { ContactForm } from "@/components/landing/contact-form";

/* ============================================================
   LANDING PAGE — BrzoJelo platforma
   ============================================================ */

const STEPS = [
  { num: 1, icon: QrCode, title: "Skenirajte QR kod", desc: "Svaki sto ima svoj QR kod. Skenirajte telefonom — bez aplikacije." },
  { num: 2, icon: UtensilsCrossed, title: "Pregledajte meni", desc: "Kategorije, slike, alergeni, veličine i dodaci." },
  { num: 3, icon: ShoppingCart, title: "Naručite", desc: "Korpa sa napomenama. Na mestu, za poneti ili dostava." },
  { num: 4, icon: Bell, title: "Pratite narudžbinu", desc: "Status u realnom vremenu. Push obaveštenja kad je gotova." },
];

const FEATURES = [
  { icon: QrCode, title: "QR narudžbine", desc: "HMAC-potpisani QR kodovi za svaki sto. Bezbedan pristup bez aplikacije." },
  { icon: ChefHat, title: "Kuhinjski ekran", desc: "Kanban tabla sa statusima narudžbina. Automatska obaveštenja za kuhare." },
  { icon: BarChart3, title: "Analitika", desc: "Prihod, vrhunci dana, najprodavanije stavke. PDF i CSV export." },
  { icon: Truck, title: "Sistem dostave", desc: "GPS praćenje, chat, ocene dostavljača, foto dokaz isporuke." },
  { icon: Package, title: "Zalihe", desc: "Automatska upozorenja o niskim zalihama. Povezano sa menijem." },
  { icon: Megaphone, title: "Marketing", desc: "SMS i Viber kampanje. Ciljane promocije po segmentu mušterija." },
  { icon: Trophy, title: "Loyalty program", desc: "Bodovi za narudžbine, VIP nivoi, nagrade za stalne mušterije." },
  { icon: Monitor, title: "Multi-stanica", desc: "1-4 monitora: kuhinja, narudžbine, recepcija, dostava." },
  { icon: Shield, title: "Osoblje i audit", desc: "PIN pristup za osoblje. Audit log svih aktivnosti u sistemu." },
  { icon: Smartphone, title: "PWA aplikacija", desc: "Instalirajte kao aplikaciju na telefon. Push notifikacije za status narudžbine." },
  { icon: Moon, title: "Tamna tema", desc: "Potpuna podrška za tamni režim. Idealno za noćne smene." },
  { icon: Puzzle, title: "Modularno", desc: "Aktivirajte samo module koji vam trebaju. Skalirajte po potrebi." },
];

const OWNER_FEATURES = [
  { icon: UtensilsCrossed, text: "Kompletno upravljanje menijem sa kategorijama, slikama, alergenima i varijantama" },
  { icon: ShoppingCart, text: "Pregled svih narudžbina u realnom vremenu sa automatskim osvežavanjem" },
  { icon: QrCode, text: "Generisanje QR kodova sa batch štampom — za svaki sto posebno" },
  { icon: BarChart3, text: "Detaljna analitika: prihod, trendovi, vrhunci, najprodavanije stavke" },
  { icon: Users, text: "Baza mušterija sa automatskim prikupljanjem podataka" },
  { icon: Settings, text: "Podešavanja lokala: GPS, geofence, radno vreme, broj stolova" },
];

const DELIVERY_FEATURES = [
  { icon: MapPin, text: "GPS praćenje u realnom vremenu na mapi" },
  { icon: MessageCircle, text: "Chat između dostavljača i mušterije" },
  { icon: Star, text: "Sistem ocena dostavljača (1-5 zvezdica)" },
  { icon: Camera, text: "Foto dokaz isporuke" },
  { icon: Clock, text: "ETA kalkulacija sa automatskim ažuriranjem" },
  { icon: Navigation, text: "Pametna raspodela — prihvati/odbij sa odbrojavanjem" },
];

const MODULES = [
  { key: "menu", icon: UtensilsCrossed, name: "Meni & narudžbine", desc: "Osnova platforme", free: true },
  { key: "details", icon: ClipboardList, name: "Detalji menija", desc: "Alergeni, kalorije, bedževi", free: false },
  { key: "variants", icon: Layers, name: "Veličine", desc: "S/M/L sa cenama", free: false },
  { key: "addons", icon: PlusCircle, name: "Dodaci", desc: "Ekstra sir, sosevi...", free: false },
  { key: "delivery", icon: Truck, name: "Dostava", desc: "GPS, chat, ocene", free: false },
  { key: "analytics", icon: BarChart3, name: "Analitika", desc: "Izveštaji i trendovi", free: false },
  { key: "inventory", icon: Package, name: "Inventar", desc: "Praćenje zaliha", free: false },
  { key: "marketing", icon: Megaphone, name: "Marketing", desc: "SMS/Viber kampanje", free: false },
  { key: "loyalty", icon: Trophy, name: "Loyalty", desc: "Bodovi i nagrade", free: false },
  { key: "staff", icon: Shield, name: "Osoblje", desc: "PIN pristup, audit", free: false },
  { key: "station", icon: Monitor, name: "Multi-stanica", desc: "1-4 monitora", free: false },
];

const STATS = [
  { num: "50+", label: "Restorana", icon: Store },
  { num: "125,000+", label: "Narudžbina", icon: ShoppingCart },
  { num: "15+", label: "Gradova", icon: MapPin },
  { num: "99.9%", label: "Uptime", icon: Zap },
];

const TESTIMONIALS = [
  { quote: "Narudžbine su porasle 40% od kad koristimo BrzoJelo.", name: "Marko P.", place: "Burger Kuća, Beograd" },
  { quote: "Kuhinjski ekran nam je promenio način rada. Nema više papirnih narudžbina.", name: "Jelena S.", place: "Pizzeria Roma, Novi Sad" },
  { quote: "Dostava funkcioniše savršeno. Mušterije obožavaju live praćenje.", name: "Stefan M.", place: "Grill Master, Niš" },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen">
      <LandingNav />

      {/* ===== HERO ===== */}
      <section className="relative overflow-hidden bg-gradient-to-br from-red-50/60 via-white to-orange-50/40 dark:from-red-950/20 dark:via-[#111111] dark:to-orange-950/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-12 px-4 py-20 lg:flex-row lg:px-8 lg:py-28">
          <div className="flex-1 text-center lg:text-left">
            <div className="mb-4 inline-block rounded-full bg-brand/10 px-4 py-1.5 text-sm font-semibold text-brand">
              Već koristi 50+ restorana u Srbiji
            </div>
            <h1 className="mb-6 text-4xl font-extrabold leading-tight tracking-tight text-gray-900 dark:text-white sm:text-5xl lg:text-6xl">
              Digitalizujte vaš restoran{" "}
              <span className="text-brand">za 15 minuta</span>
            </h1>
            <p className="mx-auto mb-8 max-w-xl text-lg text-gray-600 dark:text-gray-400 lg:mx-0">
              QR narudžbine, kuhinjski ekran, dostava, analitika — sve u jednoj platformi. Bez provizije po narudžbini.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start">
              <Link href="/admin/login" className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-7 py-3.5 text-base font-semibold text-white shadow-lg shadow-brand/25 transition hover:bg-brand-dark hover:shadow-xl">
                Registrujte vaš restoran <ArrowRight size={18} />
              </Link>
              <a href="#demo" className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-border bg-white px-7 py-3.5 text-base font-semibold text-gray-700 transition hover:border-brand hover:text-brand dark:bg-transparent dark:text-gray-300 dark:border-gray-600 dark:hover:border-brand">
                Pogledajte demo meni
              </a>
            </div>
          </div>

          {/* Phone mockup */}
          <div className="hidden flex-1 items-center justify-center lg:flex">
            <div className="landing-float relative w-[280px]">
              <div className="rounded-[2.5rem] border-[6px] border-gray-800 bg-white p-4 shadow-2xl dark:border-gray-600 dark:bg-[#1e1e1e]">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm font-bold text-gray-900 dark:text-white">Burger Kuća</span>
                  <span className="h-2.5 w-2.5 rounded-full bg-green-500" />
                </div>
                <div className="mb-3 flex gap-1.5">
                  <span className="rounded-full bg-brand/10 px-2.5 py-0.5 text-xs font-medium text-brand">Burgeri</span>
                  <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-500 dark:bg-gray-700 dark:text-gray-400">Pomfrit</span>
                  <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-500 dark:bg-gray-700 dark:text-gray-400">Pića</span>
                </div>
                {[
                  { name: "Classic Burger", price: "590", badge: null },
                  { name: "Cheese Deluxe", price: "750", badge: "Popularno" },
                  { name: "Veggie Wrap", price: "450", badge: "Novo" },
                ].map((item) => (
                  <div key={item.name} className="mb-2 flex items-center justify-between rounded-lg border border-border p-2.5 dark:border-gray-700">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-gray-900 dark:text-white">{item.name}</span>
                        {item.badge && <span className="rounded-full bg-green-100 px-1.5 py-0.5 text-[9px] font-bold text-green-700 dark:bg-green-900/30 dark:text-green-400">{item.badge}</span>}
                      </div>
                      <span className="text-xs font-bold text-brand">{item.price} RSD</span>
                    </div>
                    <div className="flex h-7 w-7 items-center justify-center rounded-md bg-brand text-white"><PlusCircle size={14} /></div>
                  </div>
                ))}
                <div className="mt-3 rounded-lg bg-brand px-3 py-2 text-center text-xs font-bold text-white">
                  🛒 3 stavke — 1,790 RSD
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== KAKO RADI ===== */}
      <section id="kako-radi" className="bg-white py-20 dark:bg-[#111111]">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <AnimateOnScroll>
            <div className="mb-14 text-center">
              <h2 className="mb-3 text-3xl font-extrabold text-gray-900 dark:text-white sm:text-4xl">Kako funkcioniše?</h2>
              <p className="text-lg text-muted">Četiri koraka od skeniranja do gotove narudžbine.</p>
            </div>
          </AnimateOnScroll>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, i) => (
              <AnimateOnScroll key={step.num} delay={i * 100}>
                <div className="relative text-center">
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-brand text-xl font-bold text-white shadow-lg shadow-brand/20">
                    {step.num}
                  </div>
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-brand/10 text-brand">
                    <step.icon size={24} />
                  </div>
                  <h3 className="mb-1.5 text-lg font-bold text-gray-900 dark:text-white">{step.title}</h3>
                  <p className="text-sm text-muted">{step.desc}</p>
                </div>
              </AnimateOnScroll>
            ))}
          </div>
        </div>
      </section>

      {/* ===== MOGUCNOSTI ===== */}
      <section id="mogucnosti" className="bg-gray-50 py-20 dark:bg-[#161616]">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <AnimateOnScroll>
            <div className="mb-14 text-center">
              <h2 className="mb-3 text-3xl font-extrabold text-gray-900 dark:text-white sm:text-4xl">Mogućnosti platforme</h2>
              <p className="text-lg text-muted">Sve što vam treba za moderno poslovanje — na jednom mestu.</p>
            </div>
          </AnimateOnScroll>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <AnimateOnScroll key={f.title} delay={i * 60}>
                <div className="group rounded-xl border border-border bg-white p-6 shadow-sm transition hover:shadow-md dark:border-gray-700 dark:bg-[#1e1e1e]">
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg bg-brand/10 text-brand transition group-hover:bg-brand group-hover:text-white">
                    <f.icon size={22} />
                  </div>
                  <h3 className="mb-1 font-bold text-gray-900 dark:text-white">{f.title}</h3>
                  <p className="text-sm text-muted">{f.desc}</p>
                </div>
              </AnimateOnScroll>
            ))}
          </div>
        </div>
      </section>

      {/* ===== ZA RESTORANE ===== */}
      <section id="restorani" className="bg-white py-20 dark:bg-[#111111]">
        <div className="mx-auto flex max-w-7xl flex-col gap-14 px-4 lg:flex-row lg:items-center lg:px-8">
          <AnimateOnScroll className="flex-1">
            <div>
              <h2 className="mb-3 text-3xl font-extrabold text-gray-900 dark:text-white sm:text-4xl">Sve što vam treba za upravljanje restoranom</h2>
              <p className="mb-8 text-lg text-muted">Jedan panel, potpuna kontrola. Od menija do dostave.</p>
              <div className="space-y-4">
                {OWNER_FEATURES.map((f) => (
                  <div key={f.text} className="flex gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                      <f.icon size={18} />
                    </div>
                    <p className="text-gray-700 dark:text-gray-300">{f.text}</p>
                  </div>
                ))}
              </div>
              <Link href="/admin/login" className="mt-8 inline-flex items-center gap-2 rounded-xl bg-brand px-6 py-3 font-semibold text-white transition hover:bg-brand-dark">
                Isprobajte besplatno <ArrowRight size={16} />
              </Link>
            </div>
          </AnimateOnScroll>

          {/* Dashboard mockup */}
          <AnimateOnScroll className="flex-1" delay={200}>
            <div className="rounded-2xl border border-border bg-gray-50 p-4 shadow-xl dark:border-gray-700 dark:bg-[#1a1a1a]">
              <div className="mb-3 flex items-center gap-2 rounded-lg bg-brand px-3 py-2">
                <span className="text-sm font-bold text-white">🍔 BrzoJelo</span>
                <span className="ml-auto rounded-md bg-white/20 px-2 py-0.5 text-xs text-white">Admin</span>
              </div>
              <div className="grid grid-cols-3 gap-2 mb-3">
                {[
                  { label: "Narudžbine", val: "847" },
                  { label: "Prihod", val: "1.2M" },
                  { label: "Prosečna", val: "1,420" },
                ].map((s) => (
                  <div key={s.label} className="rounded-lg bg-white p-3 text-center dark:bg-[#1e1e1e]">
                    <div className="text-lg font-bold text-gray-900 dark:text-white">{s.val}</div>
                    <div className="text-xs text-muted">{s.label}</div>
                  </div>
                ))}
              </div>
              <div className="rounded-lg bg-white p-3 dark:bg-[#1e1e1e]">
                <div className="mb-2 text-xs font-semibold text-muted">Prihod (7 dana)</div>
                <div className="flex items-end gap-1.5 h-16">
                  {[40, 65, 50, 80, 70, 95, 85].map((h, i) => (
                    <div key={i} className="flex-1 rounded-t bg-brand/80" style={{ height: `${h}%` }} />
                  ))}
                </div>
              </div>
            </div>
          </AnimateOnScroll>
        </div>
      </section>

      {/* ===== DEMO MENI ===== */}
      <section id="demo" className="bg-gray-50 py-20 dark:bg-[#161616]">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <AnimateOnScroll>
            <div className="mb-12 text-center">
              <h2 className="mb-3 text-3xl font-extrabold text-gray-900 dark:text-white sm:text-4xl">Profesionalan meni za vaš restoran</h2>
              <p className="text-lg text-muted">Slike, opisi, alergeni, veličine, dodaci — prilagođeno vašem brendu.</p>
            </div>
          </AnimateOnScroll>
          <div className="flex justify-center">
            <AnimateOnScroll delay={150}>
              <div className="flex flex-wrap justify-center gap-3">
                {["Kategorije", "Varijante (S/M/L)", "Dodaci", "Alergeni", "Bedževi", "Dark tema", "PWA"].map((tag) => (
                  <span key={tag} className="flex items-center gap-1.5 rounded-full border border-border bg-white px-4 py-2 text-sm font-medium text-gray-700 dark:border-gray-600 dark:bg-[#1e1e1e] dark:text-gray-300">
                    <Check size={14} className="text-brand" /> {tag}
                  </span>
                ))}
              </div>
            </AnimateOnScroll>
          </div>
        </div>
      </section>

      {/* ===== DOSTAVA ===== */}
      <section id="dostava" className="bg-white py-20 dark:bg-[#111111]">
        <div className="mx-auto flex max-w-7xl flex-col gap-14 px-4 lg:flex-row-reverse lg:items-center lg:px-8">
          <AnimateOnScroll className="flex-1">
            <div>
              <h2 className="mb-3 text-3xl font-extrabold text-gray-900 dark:text-white sm:text-4xl">Kompletna dostava iz jednog sistema</h2>
              <p className="mb-8 text-lg text-muted">GPS praćenje, chat, ocene — sve integrisano.</p>
              <div className="space-y-4">
                {DELIVERY_FEATURES.map((f) => (
                  <div key={f.text} className="flex gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-100 text-orange-600 dark:bg-orange-900/20 dark:text-orange-400">
                      <f.icon size={18} />
                    </div>
                    <p className="text-gray-700 dark:text-gray-300">{f.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </AnimateOnScroll>

          {/* Delivery mockup */}
          <AnimateOnScroll className="flex-1" delay={200}>
            <div className="rounded-2xl border border-border bg-gradient-to-br from-green-50 to-blue-50 p-6 shadow-xl dark:border-gray-700 dark:from-green-950/20 dark:to-blue-950/20">
              <div className="mb-4 rounded-xl bg-white/80 p-4 backdrop-blur dark:bg-[#1e1e1e]/80">
                <div className="mb-2 flex items-center gap-2">
                  <div className="h-8 w-8 rounded-full bg-brand/10 text-center leading-8 text-sm font-bold text-brand">SM</div>
                  <div>
                    <div className="text-sm font-bold text-gray-900 dark:text-white">Stefan M.</div>
                    <div className="flex items-center gap-1">
                      {[1,2,3,4,5].map((s) => <Star key={s} size={10} className="fill-yellow-400 text-yellow-400" />)}
                      <span className="text-xs text-muted ml-1">4.9</span>
                    </div>
                  </div>
                  <div className="ml-auto rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-bold text-green-700 dark:bg-green-900/30 dark:text-green-400">Na putu</div>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted">
                  <Clock size={14} /> <span>ETA: 12 min</span>
                  <span className="mx-1">|</span>
                  <MapPin size={14} /> <span>2.3 km</span>
                </div>
              </div>
              <div className="flex gap-2">
                <div className="flex-1 rounded-lg bg-white/60 p-3 text-center dark:bg-[#1e1e1e]/60">
                  <MessageCircle size={20} className="mx-auto mb-1 text-blue-500" />
                  <span className="text-xs font-medium text-gray-600 dark:text-gray-400">Chat</span>
                </div>
                <div className="flex-1 rounded-lg bg-white/60 p-3 text-center dark:bg-[#1e1e1e]/60">
                  <Camera size={20} className="mx-auto mb-1 text-purple-500" />
                  <span className="text-xs font-medium text-gray-600 dark:text-gray-400">Foto</span>
                </div>
                <div className="flex-1 rounded-lg bg-white/60 p-3 text-center dark:bg-[#1e1e1e]/60">
                  <Navigation size={20} className="mx-auto mb-1 text-green-500" />
                  <span className="text-xs font-medium text-gray-600 dark:text-gray-400">Navigacija</span>
                </div>
              </div>
            </div>
          </AnimateOnScroll>
        </div>
      </section>

      {/* ===== MODULI ===== */}
      <section className="bg-gray-50 py-20 dark:bg-[#161616]">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <AnimateOnScroll>
            <div className="mb-14 text-center">
              <h2 className="mb-3 text-3xl font-extrabold text-gray-900 dark:text-white sm:text-4xl">Birajte module po vašoj meri</h2>
              <p className="text-lg text-muted">Ne plaćate ono što ne koristite. Aktivirajte module kada vam zatrebaju.</p>
            </div>
          </AnimateOnScroll>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {MODULES.map((m, i) => (
              <AnimateOnScroll key={m.key} delay={i * 50}>
                <div className={`flex items-center gap-3 rounded-xl border p-4 transition ${m.free ? "border-green-300 bg-green-50 dark:border-green-800 dark:bg-green-950/20" : "border-border bg-white dark:border-gray-700 dark:bg-[#1e1e1e]"}`}>
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${m.free ? "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400" : "bg-brand/10 text-brand"}`}>
                    <m.icon size={20} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-gray-900 dark:text-white text-sm">{m.name}</span>
                      {m.free && <span className="rounded-full bg-green-200 px-2 py-0.5 text-[10px] font-bold text-green-800 dark:bg-green-800 dark:text-green-200">BESPLATNO</span>}
                    </div>
                    <span className="text-xs text-muted">{m.desc}</span>
                  </div>
                  <div className={`h-5 w-9 rounded-full ${m.free ? "bg-green-500" : "bg-gray-300 dark:bg-gray-600"}`}>
                    <div className={`h-5 w-5 rounded-full border-2 bg-white transition ${m.free ? "translate-x-4 border-green-500" : "border-gray-300 dark:border-gray-600"}`} />
                  </div>
                </div>
              </AnimateOnScroll>
            ))}
          </div>
          <AnimateOnScroll delay={200}>
            <p className="mt-8 text-center text-sm text-muted">
              Osnovna platforma je besplatna — uključuje meni, narudžbine, kuhinjski ekran i recepciju.
            </p>
          </AnimateOnScroll>
        </div>
      </section>

      {/* ===== STATS ===== */}
      <section className="bg-gradient-to-r from-brand to-brand-dark py-16">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <div className="grid grid-cols-2 gap-8 lg:grid-cols-4">
            {STATS.map((s) => (
              <div key={s.label} className="text-center text-white">
                <s.icon size={28} className="mx-auto mb-2 opacity-80" />
                <div className="text-3xl font-extrabold sm:text-4xl">{s.num}</div>
                <div className="mt-1 text-sm font-medium opacity-80">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== TESTIMONIALI ===== */}
      <section className="bg-white py-20 dark:bg-[#111111]">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <AnimateOnScroll>
            <div className="mb-14 text-center">
              <h2 className="mb-3 text-3xl font-extrabold text-gray-900 dark:text-white sm:text-4xl">Šta kažu naši korisnici</h2>
            </div>
          </AnimateOnScroll>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {TESTIMONIALS.map((t, i) => (
              <AnimateOnScroll key={t.name} delay={i * 100}>
                <div className="rounded-xl border border-border bg-gray-50 p-6 dark:border-gray-700 dark:bg-[#1a1a1a]">
                  <div className="mb-3 flex gap-0.5">
                    {[1,2,3,4,5].map((s) => <Star key={s} size={16} className="fill-yellow-400 text-yellow-400" />)}
                  </div>
                  <p className="mb-4 text-gray-700 dark:text-gray-300">&ldquo;{t.quote}&rdquo;</p>
                  <div>
                    <div className="font-semibold text-gray-900 dark:text-white">{t.name}</div>
                    <div className="text-sm text-muted">{t.place}</div>
                  </div>
                </div>
              </AnimateOnScroll>
            ))}
          </div>
        </div>
      </section>

      {/* ===== CTA + KONTAKT FORMA ===== */}
      <section id="kontakt" className="bg-gray-50 py-20 dark:bg-[#161616]">
        <div className="mx-auto max-w-6xl px-4 lg:px-8">
          <AnimateOnScroll>
            <div className="mb-12 text-center">
              <h2 className="mb-3 text-3xl font-extrabold text-gray-900 dark:text-white sm:text-4xl">
                Spremni da digitalizujete vaš restoran?
              </h2>
              <p className="text-lg text-muted">
                Registrujte se za 2 minuta ili nam pišite — odgovaramo u roku od 24h.
              </p>
            </div>
          </AnimateOnScroll>

          <div className="grid gap-10 lg:grid-cols-5">
            {/* Contact form */}
            <AnimateOnScroll className="lg:col-span-3">
              <div className="rounded-2xl border border-border bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-[#1e1e1e] sm:p-8">
                <h3 className="mb-6 text-xl font-bold text-gray-900 dark:text-white">Pošaljite nam poruku</h3>
                <ContactForm />
              </div>
            </AnimateOnScroll>

            {/* Quick info + CTA */}
            <AnimateOnScroll className="lg:col-span-2" delay={150}>
              <div className="space-y-5">
                <Link href="/admin/login" className="flex items-center justify-center gap-2 rounded-xl bg-brand px-6 py-4 text-lg font-bold text-white shadow-lg shadow-brand/25 transition hover:bg-brand-dark hover:shadow-xl">
                  Započnite besplatno <ArrowRight size={20} />
                </Link>

                <div className="rounded-2xl border border-border bg-white p-6 dark:border-gray-700 dark:bg-[#1e1e1e]">
                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand"><Mail size={20} /></div>
                      <div>
                        <div className="text-sm font-medium text-gray-900 dark:text-white">Email</div>
                        <a href="mailto:info@brzojelo.rs" className="text-sm text-brand hover:underline">info@brzojelo.rs</a>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand"><Phone size={20} /></div>
                      <div>
                        <div className="text-sm font-medium text-gray-900 dark:text-white">Telefon</div>
                        <a href="tel:+381111234567" className="text-sm text-brand hover:underline">+381 11 123 4567</a>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand"><MapPin size={20} /></div>
                      <div>
                        <div className="text-sm font-medium text-gray-900 dark:text-white">Lokacija</div>
                        <p className="text-sm text-muted">Beograd, Srbija</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-green-200 bg-green-50 p-5 text-center dark:border-green-800 dark:bg-green-950/20">
                  <p className="text-sm font-medium text-green-800 dark:text-green-300">Bez ugovora. Bez provizije po narudžbini. Otkažite kad hoćete.</p>
                </div>
              </div>
            </AnimateOnScroll>
          </div>
        </div>
      </section>

      {/* ===== FOOTER ===== */}
      <footer className="bg-gray-900 py-12 text-gray-400 dark:bg-[#0a0a0a]">
        <div className="mx-auto max-w-7xl px-4 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <div className="mb-3 text-lg font-bold text-white">🍔 BrzoJelo</div>
              <p className="text-sm">Brza hrana, brza narudžbina. Platforma za digitalno naručivanje u restoranima.</p>
            </div>
            <div>
              <div className="mb-3 text-sm font-semibold uppercase tracking-wider text-gray-500">Platforma</div>
              <ul className="space-y-2 text-sm">
                <li><a href="#kako-radi" className="hover:text-white transition">Kako funkcioniše</a></li>
                <li><a href="#mogucnosti" className="hover:text-white transition">Mogućnosti</a></li>
                <li><a href="#dostava" className="hover:text-white transition">Dostava</a></li>
                <li><a href="#demo" className="hover:text-white transition">Demo meni</a></li>
              </ul>
            </div>
            <div>
              <div className="mb-3 text-sm font-semibold uppercase tracking-wider text-gray-500">Kompanija</div>
              <ul className="space-y-2 text-sm">
                <li><Link href="/o-nama" className="hover:text-white transition">O nama</Link></li>
                <li><Link href="/kontakt" className="hover:text-white transition">Kontakt</Link></li>
                <li><Link href="/admin/login" className="hover:text-white transition">Prijava</Link></li>
              </ul>
            </div>
            <div>
              <div className="mb-3 text-sm font-semibold uppercase tracking-wider text-gray-500">Pravno</div>
              <ul className="space-y-2 text-sm">
                <li><Link href="/uslovi" className="hover:text-white transition">Uslovi korišćenja</Link></li>
                <li><Link href="/privatnost" className="hover:text-white transition">Politika privatnosti</Link></li>
              </ul>
            </div>
          </div>
          <div className="mt-10 border-t border-gray-800 pt-6 text-center text-sm">
            &copy; 2026 BrzoJelo. Sva prava zadržana.
          </div>
        </div>
      </footer>
    </div>
  );
}
