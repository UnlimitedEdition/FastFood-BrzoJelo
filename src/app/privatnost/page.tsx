import Link from "next/link";
import { LandingNav } from "@/components/landing/landing-client";

export default function PrivatnostPage() {
  return (
    <div className="min-h-screen">
      <LandingNav />

      <div className="mx-auto max-w-3xl px-4 py-16 lg:px-8">
        <h1 className="mb-2 text-3xl font-extrabold text-gray-900 dark:text-white">Politika privatnosti</h1>
        <p className="mb-10 text-sm text-muted">Poslednja izmena: april 2026.</p>

        <div className="prose prose-gray max-w-none space-y-6 text-gray-600 dark:text-gray-400">
          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">1. Koje podatke prikupljamo</h2>
            <p>Prikupljamo sledeće podatke u zavisnosti od uloge korisnika:</p>
            <ul className="ml-4 list-disc space-y-1">
              <li><strong>Vlasnici restorana:</strong> email adresa, naziv restorana, adresa, telefon, GPS koordinate lokala</li>
              <li><strong>Osoblje:</strong> ime, uloga, PIN (heširan — ne čuvamo originalni PIN)</li>
              <li><strong>Mušterije:</strong> broj telefona (opciono, za dostavu i loyalty), adresa za dostavu</li>
              <li><strong>Dostavljači:</strong> ime, telefon, PIN (heširan), GPS lokacija tokom dostave</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">2. Zašto prikupljamo podatke</h2>
            <ul className="ml-4 list-disc space-y-1">
              <li>Obrada i isporuka narudžbina</li>
              <li>Praćenje dostave u realnom vremenu</li>
              <li>Loyalty program (bodovi, nagrade)</li>
              <li>Analitika za vlasnike restorana</li>
              <li>Bezbednost sistema (audit log, detekcija zloupotrebe)</li>
              <li>Slanje obaveštenja o statusu narudžbine</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">3. GPS i lokacioni podaci</h2>
            <p>
              Korišćenje GPS lokacije je opciono i zahteva eksplicitnu dozvolu korisnika u pretraživaču.
              GPS koristimo za:
            </p>
            <ul className="ml-4 list-disc space-y-1">
              <li>Geofence detekciju (da li je mušterija u restoranu)</li>
              <li>Validaciju zone dostave</li>
              <li>Praćenje dostavljača tokom aktivne dostave</li>
            </ul>
            <p>
              Lokacija dostavljača se prikuplja samo tokom aktivne dostave i ne čuva se nakon završetka.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">4. Čuvanje podataka</h2>
            <p>
              Podaci se čuvaju na Supabase serverima (EU region). Korpa za kupovinu se čuva lokalno
              u pretraživaču korisnika (localStorage) i ne šalje se na server dok se narudžbina ne potvrdi.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">5. Bezbednost</h2>
            <ul className="ml-4 list-disc space-y-1">
              <li>PIN-ovi osoblja i dostavljača se heširaju — originalni PIN se nikad ne čuva</li>
              <li>QR kodovi za stolove su HMAC-potpisani protiv falsifikovanja</li>
              <li>Sve aktivnosti se beleže u audit log</li>
              <li>Primenjen je rate limiting za sprečavanje brute-force napada</li>
              <li>HTTPS komunikacija, HSTS zaglavlja, zaštita od clickjacking-a</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">6. Deljenje podataka</h2>
            <p>
              Ne delimo lične podatke sa trećim stranama. Podaci mušterija su vidljivi samo restoranu
              u kome su naručili. Dostavljači vide samo adresu i telefon za aktivnu dostavu.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">7. Prava korisnika</h2>
            <p>Imate pravo da:</p>
            <ul className="ml-4 list-disc space-y-1">
              <li>Zatražite pristup vašim ličnim podacima</li>
              <li>Zatražite ispravku netačnih podataka</li>
              <li>Zatražite brisanje vaših podataka</li>
              <li>Povučete saglasnost za korišćenje lokacije u bilo kom trenutku</li>
            </ul>
            <p>
              Za ostvarivanje ovih prava, kontaktirajte nas na{" "}
              <a href="mailto:info@brzojelo.rs" className="text-brand hover:underline">info@brzojelo.rs</a>.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">8. Kolačići i lokalno skladište</h2>
            <p>
              Koristimo localStorage za čuvanje tema podešavanja, korpe i sesije osoblja.
              Ne koristimo kolačiće za praćenje niti eksterne analitičke servise.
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
