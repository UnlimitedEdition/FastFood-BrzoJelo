"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="sr">
      <body className="flex min-h-screen flex-col items-center justify-center bg-gray-50 px-4 text-center font-sans">
        <div className="mx-auto max-w-md">
          <div className="mb-6 text-6xl">&#x26A0;&#xFE0F;</div>
          <h1 className="mb-2 text-2xl font-bold text-gray-900">
            Nesto je poslo naopako
          </h1>
          <p className="mb-6 text-gray-500">
            Doslo je do neocekivane greske. Pokusajte ponovo ili se vratite na
            pocetnu stranicu.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              onClick={reset}
              className="rounded-xl bg-[#e63946] px-6 py-3 font-semibold text-white transition hover:bg-[#c1121f]"
            >
              Pokusaj ponovo
            </button>
            <a
              href="/"
              className="rounded-xl border border-gray-300 px-6 py-3 font-semibold text-gray-700 transition hover:bg-gray-100"
            >
              Pocetna stranica
            </a>
          </div>
          {error.digest && (
            <p className="mt-6 text-xs text-gray-400">
              Kod greske: {error.digest}
            </p>
          )}
        </div>
      </body>
    </html>
  );
}
