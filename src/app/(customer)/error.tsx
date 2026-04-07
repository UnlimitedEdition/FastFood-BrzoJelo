"use client";

import { useEffect } from "react";

export default function CustomerError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Customer page error:", error);
  }, [error]);

  function handleClearCartAndRetry() {
    try {
      localStorage.removeItem("brzojelo-cart");
    } catch {}
    reset();
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <div className="mx-auto max-w-md">
        <div className="mb-6 text-5xl">&#x1F354;</div>
        <h1 className="mb-2 text-2xl font-bold text-gray-900 dark:text-white">
          Ups! Nesto nije u redu
        </h1>
        <p className="mb-6 text-muted">
          Doslo je do greske pri ucitavanju stranice. Pokusajte ponovo.
        </p>
        <div className="flex flex-col gap-3">
          <button
            onClick={reset}
            className="rounded-xl bg-brand px-6 py-3 font-semibold text-white transition hover:bg-brand-dark"
          >
            Pokusaj ponovo
          </button>
          <button
            onClick={handleClearCartAndRetry}
            className="rounded-xl border border-border px-6 py-3 text-sm font-medium text-muted transition hover:bg-gray-100 dark:hover:bg-gray-800"
          >
            Isprazni korpu i pokusaj ponovo
          </button>
          <a
            href="/"
            className="text-sm text-muted underline hover:no-underline"
          >
            Nazad na pocetnu
          </a>
        </div>
        {error.digest && (
          <p className="mt-6 text-xs text-muted">Kod greske: {error.digest}</p>
        )}
      </div>
    </div>
  );
}
