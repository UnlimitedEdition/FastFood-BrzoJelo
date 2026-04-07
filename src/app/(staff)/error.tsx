"use client";

import { useEffect } from "react";

export default function StaffError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Staff panel error:", error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <div className="mx-auto max-w-md">
        <div className="mb-6 text-5xl">&#x1F6A7;</div>
        <h1 className="mb-2 text-2xl font-bold text-gray-900 dark:text-white">
          Greska u panelu
        </h1>
        <p className="mb-6 text-muted">
          Doslo je do greske. Pokusajte ponovo ili se prijavite ponovo.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button
            onClick={reset}
            className="rounded-xl bg-brand px-6 py-3 font-semibold text-white transition hover:bg-brand-dark"
          >
            Pokusaj ponovo
          </button>
          <a
            href="/admin/login"
            className="rounded-xl border border-border px-6 py-3 font-semibold text-gray-700 dark:text-gray-300 transition hover:bg-gray-100 dark:hover:bg-gray-800"
          >
            Na login
          </a>
        </div>
        {error.digest && (
          <p className="mt-6 text-xs text-muted">Kod greske: {error.digest}</p>
        )}
      </div>
    </div>
  );
}
