import Link from "next/link";

export default function StaffNotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <div className="mx-auto max-w-md">
        <div className="mb-4 text-7xl font-bold text-brand">404</div>
        <h1 className="mb-2 text-xl font-bold text-gray-900 dark:text-white">
          Stranica nije pronadjena
        </h1>
        <p className="mb-6 text-muted">
          Ova stranica ne postoji u admin panelu.
        </p>
        <Link
          href="/admin/menu"
          className="inline-block rounded-xl bg-brand px-6 py-3 font-semibold text-white transition hover:bg-brand-dark"
        >
          Nazad na meni
        </Link>
      </div>
    </div>
  );
}
