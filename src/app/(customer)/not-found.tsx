import Link from "next/link";

export default function CustomerNotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <div className="mx-auto max-w-md">
        <div className="mb-4 text-6xl">&#x1F50D;</div>
        <h1 className="mb-2 text-2xl font-bold text-gray-900 dark:text-white">
          Restoran nije pronadjen
        </h1>
        <p className="mb-8 text-muted">
          Stranica koju trazite ne postoji. Proverite link ili skenirajte QR kod ponovo.
        </p>
        <Link
          href="/"
          className="inline-block rounded-xl bg-brand px-6 py-3 font-semibold text-white transition hover:bg-brand-dark"
        >
          Nazad na pocetnu
        </Link>
      </div>
    </div>
  );
}
