"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { createClient } from "@/lib/supabase/client";
import { generateTableToken } from "@/lib/table-token";

interface TableUrl {
  table: number;
  url: string;
}

export default function QRGeneratorPage() {
  const [slug, setSlug] = useState("");
  const [tableCount, setTableCount] = useState(10);
  const [baseUrl, setBaseUrl] = useState("");
  const [tableUrls, setTableUrls] = useState<TableUrl[]>([]);

  useEffect(() => {
    setBaseUrl(window.location.origin);

    async function loadSlug() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: restaurant } = await supabase
        .from("restaurants")
        .select("slug")
        .eq("owner_id", user.id)
        .single();

      if (restaurant) setSlug(restaurant.slug);
    }
    loadSlug();
  }, []);

  // Generate signed URLs whenever slug or tableCount changes
  useEffect(() => {
    if (!slug || !baseUrl) return;

    async function generate() {
      const urls: TableUrl[] = [];
      for (let i = 1; i <= tableCount; i++) {
        const token = await generateTableToken(slug, i);
        urls.push({
          table: i,
          url: `${baseUrl}/r/${slug}?table=${i}&token=${token}`,
        });
      }
      setTableUrls(urls);
    }
    generate();
  }, [slug, tableCount, baseUrl]);

  function handlePrint() {
    window.print();
  }

  if (!slug) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-muted">Učitavanje...</div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="mb-6 flex items-center justify-between print:hidden">
        <h1 className="text-2xl font-bold">QR Kodovi za stolove</h1>
        <div className="flex items-center gap-3">
          <label className="text-sm font-medium">Broj stolova:</label>
          <input
            type="number"
            min={1}
            max={100}
            value={tableCount}
            onChange={(e) => setTableCount(parseInt(e.target.value) || 1)}
            className="w-20 rounded-lg border border-border px-3 py-1 text-center"
          />
          <button
            onClick={handlePrint}
            className="rounded-lg bg-brand px-4 py-2 font-medium text-white hover:bg-brand-dark"
          >
            Štampaj
          </button>
        </div>
      </div>

      <div className="mb-4 rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700 print:hidden">
        Svaki QR kod sadrži potpisani token — mušterija ne može da menja broj stola u URL-u.
      </div>

      <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-4">
        {tableUrls.map(({ table, url }) => (
          <div
            key={table}
            className="flex flex-col items-center rounded-xl border border-border bg-white p-6 text-center"
          >
            <QRCodeSVG value={url} size={160} level="M" includeMargin />
            <p className="mt-3 text-lg font-bold">Sto #{table}</p>
            <p className="mt-1 text-xs text-muted">Skeniraj za meni</p>
          </div>
        ))}
      </div>
    </div>
  );
}
