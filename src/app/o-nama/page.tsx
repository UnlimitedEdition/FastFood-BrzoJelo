import Link from "next/link";
import { LandingNav } from "@/components/landing/landing-client";
import { Target, Lightbulb, Users, Rocket, Heart, ShieldCheck } from "lucide-react";

export default function ONamaPage() {
  return (
    <div className="min-h-screen">
      <LandingNav />

      {/* Hero */}
      <section className="bg-gradient-to-br from-red-50/60 via-white to-orange-50/40 py-16 dark:from-red-950/20 dark:via-[#111111] dark:to-orange-950/10">
        <div className="mx-auto max-w-4xl px-4 text-center lg:px-8">
          <h1 className="mb-4 text-4xl font-extrabold text-gray-900 dark:text-white sm:text-5xl">O nama</h1>
          <p className="text-lg text-muted">
            BrzoJelo je platforma koja pomaže restoranima da modernizuju svoje poslovanje — od naručivanja do dostave.
          </p>
        </div>
      </section>

      {/* Story */}
      <section className="bg-white py-16 dark:bg-[#111111]">
        <div className="mx-auto max-w-4xl px-4 lg:px-8">
          <div className="mb-12">
            <h2 className="mb-4 text-2xl font-extrabold text-gray-900 dark:text-white">Naša priča</h2>
            <div className="space-y-4 text-gray-600 dark:text-gray-400">
              <p>
                BrzoJelo je nastao iz jednostavne ideje — zašto bi naručivanje hrane u restoranu bilo komplikovano?
                Skenirate QR kod, pregledate meni, naručite i pratite narudžbinu u realnom vremenu. Bez čekanja konobara,
                bez nedoumice oko menija, bez papirnih računa.
              </p>
              <p>
                Platforma je dizajnirana za srpsko tržište — sav interfejs je na srpskom jeziku, cene su u dinarima,
                a sistem podržava sve tipove naručivanja: na mestu, za poneti i dostavu.
              </p>
              <p>
                Za vlasnike restorana, BrzoJelo je kompletan alat za upravljanje — od menija i narudžbina, preko
                kuhinjskog ekrana i analitike, do dostave sa GPS praćenjem i loyalty programa za mušterije.
              </p>
            </div>
          </div>

          {/* Values */}
          <h2 className="mb-8 text-2xl font-extrabold text-gray-900 dark:text-white">Naše vrednosti</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { icon: Target, title: "Jednostavnost", desc: "Sistem mora biti jednostavan i za mušteriju i za osoblje. Bez obuke, bez komplikacija." },
              { icon: Lightbulb, title: "Inovacija", desc: "QR naručivanje, real-time praćenje, GPS dostava — koristimo tehnologiju koja stvarno pomaže." },
              { icon: Users, title: "Lokalno tržište", desc: "Pravimo platformu za srpske restorane — jezik, valuta, navike mušterija, sve je prilagođeno." },
              { icon: Rocket, title: "Brzina", desc: "Restoran može da se digitalizuje za 15 minuta. Bez dugih ugovora i implementacija." },
              { icon: Heart, title: "Bez provizije", desc: "Ne uzimamo procenat od narudžbina. Vaš prihod ostaje vaš." },
              { icon: ShieldCheck, title: "Sigurnost", desc: "HMAC-potpisani QR kodovi, PIN autentikacija za osoblje, audit log svih aktivnosti." },
            ].map((v) => (
              <div key={v.title} className="rounded-xl border border-border bg-gray-50 p-5 dark:border-gray-700 dark:bg-[#1a1a1a]">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-brand/10 text-brand">
                  <v.icon size={20} />
                </div>
                <h3 className="mb-1 font-bold text-gray-900 dark:text-white">{v.title}</h3>
                <p className="text-sm text-muted">{v.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-gray-50 py-12 dark:bg-[#161616]">
        <div className="mx-auto max-w-4xl px-4 text-center">
          <h2 className="mb-4 text-2xl font-bold text-gray-900 dark:text-white">Zainteresovani?</h2>
          <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Link href="/kontakt" className="rounded-xl bg-brand px-6 py-3 font-semibold text-white transition hover:bg-brand-dark">
              Kontaktirajte nas
            </Link>
            <Link href="/admin/login" className="rounded-xl border border-border px-6 py-3 font-semibold text-gray-700 transition hover:border-brand hover:text-brand dark:text-gray-300 dark:border-gray-600">
              Registrujte se besplatno
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-border bg-gray-50 py-6 text-center text-sm text-muted dark:bg-[#0a0a0a]">
        <Link href="/" className="text-brand hover:underline">← Nazad na početnu</Link>
      </footer>
    </div>
  );
}
