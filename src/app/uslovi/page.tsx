import Link from "next/link";
import { LandingNav } from "@/components/landing/landing-client";

export default function UsloviPage() {
  return (
    <div className="min-h-screen">
      <LandingNav />

      <div className="mx-auto max-w-3xl px-4 py-16 lg:px-8">
        <h1 className="mb-2 text-3xl font-extrabold text-gray-900 dark:text-white">Uslovi korišćenja</h1>
        <p className="mb-10 text-sm text-muted">Poslednja izmena: april 2026.</p>

        <div className="prose prose-gray max-w-none space-y-6 text-gray-600 dark:text-gray-400">
          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">1. Opšte odredbe</h2>
            <p>
              Korišćenjem platforme BrzoJelo (u daljem tekstu: &quot;Platforma&quot;) prihvatate ove uslove korišćenja.
              Platforma je u vlasništvu kompanije BrzoJelo d.o.o. sa sedištem u Beogradu, Srbija.
            </p>
            <p>
              Platforma omogućava restoranima da digitalizuju proces naručivanja hrane, upravljaju menijem,
              prate narudžbine i upravljaju dostavom.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">2. Registracija i nalog</h2>
            <p>
              Za korišćenje admin funkcionalnosti potrebna je registracija sa validnom email adresom.
              Korisnik je odgovoran za tačnost podataka koje unosi i za bezbednost svog naloga.
            </p>
            <p>
              Zadržavamo pravo da suspendujemo ili ukinemo naloge koji krše ove uslove.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">3. Korišćenje platforme</h2>
            <p>
              Platforma se koristi isključivo u svrhu upravljanja restoranskim poslovanjem.
              Zabranjeno je korišćenje platforme za nezakonite aktivnosti, zloupotrebu podataka korisnika
              ili bilo kakve radnje koje mogu ugroziti integritet sistema.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">4. Plaćanje i naknade</h2>
            <p>
              Osnovna platforma (meni, narudžbine, kuhinjski ekran, recepcija) je besplatna.
              Dodatni moduli (dostava, analitika, marketing, loyalty) se naplaćuju prema važećem cenovniku.
              Ne naplaćujemo proviziju po narudžbini.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">5. Odgovornost</h2>
            <p>
              BrzoJelo se trudi da obezbedi neprekidan rad platforme, ali ne garantuje 100% dostupnost.
              Ne snosimo odgovornost za gubitak prihoda usled tehničkih problema, prekida u radu
              ili okolnosti van naše kontrole.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">6. Intelektualna svojina</h2>
            <p>
              Sav sadržaj platforme, uključujući dizajn, kod i brend, je vlasništvo BrzoJelo d.o.o.
              Sadržaj koji korisnici unose (meni, slike, opisi) ostaje u vlasništvu korisnika.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">7. Izmene uslova</h2>
            <p>
              Zadržavamo pravo da izmenimo ove uslove u bilo kom trenutku.
              O značajnim izmenama ćemo obavestiti korisnike putem emaila ili obaveštenjem na platformi.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">8. Kontakt</h2>
            <p>
              Za sva pitanja u vezi sa uslovima korišćenja, kontaktirajte nas na{" "}
              <a href="mailto:info@brzojelo.rs" className="text-brand hover:underline">info@brzojelo.rs</a>.
            </p>
          </section>
        </div>
      </div>

      <footer className="border-t border-border bg-gray-50 py-6 text-center text-sm text-muted dark:bg-[#0a0a0a]">
        <Link href="/" className="text-brand hover:underline">← Nazad na početnu</Link>
      </footer>
    </div>
  );
}
