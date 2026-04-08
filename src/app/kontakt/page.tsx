import { Mail, Phone, MapPin, Clock } from "lucide-react";
import Link from "next/link";
import { LandingNav } from "@/components/landing/landing-client";
import { ContactForm } from "@/components/landing/contact-form";

export default function KontaktPage() {
  return (
    <div className="min-h-screen">
      <LandingNav />

      <div className="mx-auto max-w-6xl px-4 py-16 lg:px-8">
        <div className="mb-12 text-center">
          <h1 className="mb-3 text-4xl font-extrabold text-gray-900 dark:text-white">Kontaktirajte nas</h1>
          <p className="text-lg text-muted">Imate pitanje, želite demo ili vas zanima saradnja? Javite nam se.</p>
        </div>

        <div className="grid gap-12 lg:grid-cols-5">
          {/* Contact form */}
          <div className="lg:col-span-3">
            <div className="rounded-2xl border border-border bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-[#1e1e1e] sm:p-8">
              <h2 className="mb-6 text-xl font-bold text-gray-900 dark:text-white">Pošaljite nam poruku</h2>
              <ContactForm />
            </div>
          </div>

          {/* Contact info */}
          <div className="lg:col-span-2">
            <div className="space-y-6">
              <div className="rounded-2xl border border-border bg-white p-6 dark:border-gray-700 dark:bg-[#1e1e1e]">
                <h3 className="mb-4 text-lg font-bold text-gray-900 dark:text-white">Kontakt informacije</h3>
                <div className="space-y-4">
                  <div className="flex gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                      <Mail size={20} />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-gray-900 dark:text-white">Email</div>
                      <a href="mailto:info@brzojelo.rs" className="text-sm text-brand hover:underline">info@brzojelo.rs</a>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                      <Phone size={20} />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-gray-900 dark:text-white">Telefon</div>
                      <a href="tel:+381111234567" className="text-sm text-brand hover:underline">+381 11 123 4567</a>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                      <MapPin size={20} />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-gray-900 dark:text-white">Adresa</div>
                      <p className="text-sm text-muted">Beograd, Srbija</p>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                      <Clock size={20} />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-gray-900 dark:text-white">Radno vreme</div>
                      <p className="text-sm text-muted">Pon-Pet: 09-17h</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-border bg-brand/5 p-6 dark:border-gray-700">
                <h3 className="mb-2 text-lg font-bold text-gray-900 dark:text-white">Želite demo?</h3>
                <p className="mb-4 text-sm text-muted">Zakažite besplatnu prezentaciju platforme za vaš restoran.</p>
                <Link href="/admin/login" className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-dark">
                  Registrujte se besplatno
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Simple footer */}
      <footer className="border-t border-border bg-gray-50 py-6 text-center text-sm text-muted dark:bg-[#0a0a0a]">
        <Link href="/" className="text-brand hover:underline">← Nazad na početnu</Link>
      </footer>
    </div>
  );
}
