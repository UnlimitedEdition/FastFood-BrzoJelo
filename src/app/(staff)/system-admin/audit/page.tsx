"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Shield, AlertTriangle, Eye } from "lucide-react";

interface AuditEntry {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  ip_address: string | null;
  user_agent: string | null;
  metadata: Record<string, unknown>;
  restaurant_id: string | null;
  created_at: string;
}

function shortenUA(ua: string): string {
  if (ua.includes("Chrome")) return "Chrome " + (ua.match(/Chrome\/(\d+)/)?.[1] || "");
  if (ua.includes("Safari") && !ua.includes("Chrome")) return "Safari";
  if (ua.includes("Firefox")) return "Firefox " + (ua.match(/Firefox\/(\d+)/)?.[1] || "");
  return ua.slice(0, 30);
}

const ACTION_LABELS: Record<string, string> = {
  order_created: "Nova narudzbina",
  driver_login: "Prijava vozaca",
  driver_login_failed: "Neuspesna prijava vozaca",
  staff_login: "Prijava osoblja",
  staff_login_failed: "Neuspesna prijava osoblja",
};

export default function GlobalAuditPage() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const supabase = createClient();

  useEffect(() => {
    async function load() {
      // System admin can read all audit logs via service role
      const res = await fetch("/api/admin/audit-log");
      if (res.ok) {
        const data = await res.json();
        setEntries(data);
      }
      setLoading(false);
    }
    load();
  }, []);

  const suspiciousIPs = new Map<string, number>();
  const last30min = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  entries
    .filter((e) => e.created_at > last30min && e.ip_address)
    .forEach((e) => suspiciousIPs.set(e.ip_address!, (suspiciousIPs.get(e.ip_address!) || 0) + 1));
  const flaggedIPs = Array.from(suspiciousIPs.entries()).filter(([, c]) => c > 10);

  if (loading) return <div className="flex min-h-[60vh] items-center justify-center text-muted">Ucitavanje...</div>;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="mb-6 flex items-center gap-2 text-2xl font-bold"><Shield size={24} /> Globalni Audit Log</h1>

      {flaggedIPs.length > 0 && (
        <div className="mb-6 rounded-xl border-2 border-red-300 bg-red-50 p-4">
          <div className="flex items-center gap-2 font-bold text-red-700"><AlertTriangle size={20} /> Sumnjiva aktivnost</div>
          {flaggedIPs.map(([ip, count]) => (
            <div key={ip} className="text-sm text-red-600">IP <span className="font-mono font-bold">{ip}</span> — {count} zahteva/30min</div>
          ))}
        </div>
      )}

      <div className="mb-4 text-sm text-muted">{entries.length} zapisa</div>

      <div className="overflow-hidden rounded-xl border border-border bg-white">
        <table className="w-full">
          <thead className="border-b border-border bg-gray-50 text-left text-sm text-muted">
            <tr>
              <th className="px-4 py-3">Vreme</th>
              <th className="px-4 py-3">Akcija</th>
              <th className="px-4 py-3">IP</th>
              <th className="px-4 py-3">Uredjaj</th>
              <th className="px-4 py-3 w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {entries.map((entry) => (
              <tr key={entry.id} className={entry.action.includes("failed") ? "bg-red-50" : ""}>
                <td className="px-4 py-3 text-sm">
                  {new Date(entry.created_at).toLocaleString("sr-RS", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                </td>
                <td className="px-4 py-3 text-sm font-medium">{ACTION_LABELS[entry.action] || entry.action}</td>
                <td className="px-4 py-3 font-mono text-sm">{entry.ip_address || "—"}</td>
                <td className="px-4 py-3 text-xs text-muted truncate max-w-[150px]">{entry.user_agent ? shortenUA(entry.user_agent) : "—"}</td>
                <td className="px-4 py-3">
                  <button onClick={() => setExpandedId(expandedId === entry.id ? null : entry.id)} className="text-muted hover:text-gray-800"><Eye size={16} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {expandedId && (() => {
        const entry = entries.find((e) => e.id === expandedId);
        if (!entry) return null;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setExpandedId(null)}>
            <div className="w-full max-w-lg rounded-2xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
              <h3 className="mb-4 text-lg font-bold">Detalji</h3>
              <div className="space-y-2 text-sm">
                <div><span className="text-muted">Akcija:</span> <strong>{ACTION_LABELS[entry.action] || entry.action}</strong></div>
                <div><span className="text-muted">Vreme:</span> {new Date(entry.created_at).toLocaleString("sr-RS")}</div>
                <div><span className="text-muted">IP:</span> <span className="font-mono">{entry.ip_address || "—"}</span></div>
                <div><span className="text-muted">User Agent:</span> <span className="text-xs break-all">{entry.user_agent || "—"}</span></div>
                <pre className="mt-2 overflow-auto rounded-lg bg-gray-100 p-3 text-xs">{JSON.stringify(entry.metadata, null, 2)}</pre>
              </div>
              <button onClick={() => setExpandedId(null)} className="mt-4 w-full rounded-lg border border-border py-2 font-medium hover:bg-gray-50">Zatvori</button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
