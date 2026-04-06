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
  created_at: string;
}

import ModuleGate from "@/components/module-gate";

export default function AuditPage() {
  return (
    <ModuleGate moduleKey="staff_management">
      <AuditContent />
    </ModuleGate>
  );
}

function AuditContent() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: restaurant } = await supabase
        .from("restaurants")
        .select("id")
        .eq("owner_id", user.id)
        .single();

      if (!restaurant) { setLoading(false); return; }

      const { data } = await supabase
        .from("audit_log")
        .select("*")
        .eq("restaurant_id", restaurant.id)
        .order("created_at", { ascending: false })
        .limit(200);

      if (data) setEntries(data);
      setLoading(false);
    }
    load();
  }, []);

  // Detect suspicious patterns
  function getSuspiciousIPs(): Map<string, number> {
    const ipCounts = new Map<string, number>();
    const last30min = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    entries
      .filter((e) => e.created_at > last30min && e.ip_address)
      .forEach((e) => {
        ipCounts.set(e.ip_address!, (ipCounts.get(e.ip_address!) || 0) + 1);
      });
    return ipCounts;
  }

  const suspiciousIPs = getSuspiciousIPs();
  const flaggedIPs = Array.from(suspiciousIPs.entries()).filter(([, count]) => count > 10);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-muted">Ucitavanje...</div>
      </div>
    );
  }

  const ACTION_LABELS: Record<string, string> = {
    order_created: "Nova narudzbina",
    order_cancelled: "Otkazana narudzbina",
    driver_login: "Prijava vozaca",
    staff_login: "Prijava osoblja",
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <Shield size={24} />
            Audit Log
          </h1>
          <p className="mt-1 text-sm text-muted">
            {entries.length} zapisa | Prati IP adrese, uredjaje i aktivnosti
          </p>
        </div>
      </div>

      {/* Suspicious activity alert */}
      {flaggedIPs.length > 0 && (
        <div className="mb-6 rounded-xl border-2 border-red-300 bg-red-50 p-4">
          <div className="flex items-center gap-2 font-bold text-red-700">
            <AlertTriangle size={20} />
            Sumnjiva aktivnost (posledjih 30 min)
          </div>
          <div className="mt-2 space-y-1">
            {flaggedIPs.map(([ip, count]) => (
              <div key={ip} className="text-sm text-red-600">
                IP <span className="font-mono font-bold">{ip}</span> — {count} zahteva
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stats cards */}
      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-border bg-white p-4">
          <div className="text-sm text-muted">Danas</div>
          <div className="mt-1 text-2xl font-bold">
            {entries.filter((e) => new Date(e.created_at).toDateString() === new Date().toDateString()).length}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-white p-4">
          <div className="text-sm text-muted">Jedinstvenih IP</div>
          <div className="mt-1 text-2xl font-bold">
            {new Set(entries.map((e) => e.ip_address).filter(Boolean)).size}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-white p-4">
          <div className="text-sm text-muted">Narudzbine</div>
          <div className="mt-1 text-2xl font-bold">
            {entries.filter((e) => e.action === "order_created").length}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-white p-4">
          <div className="text-sm text-muted">Sumnjivi IP</div>
          <div className="mt-1 text-2xl font-bold text-red-600">
            {flaggedIPs.length}
          </div>
        </div>
      </div>

      {/* Log table */}
      <div className="overflow-hidden rounded-xl border border-border bg-white">
        <table className="w-full">
          <thead className="border-b border-border bg-gray-50 text-left text-sm text-muted">
            <tr>
              <th className="px-4 py-3">Vreme</th>
              <th className="px-4 py-3">Akcija</th>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">IP adresa</th>
              <th className="px-4 py-3">Uredjaj</th>
              <th className="px-4 py-3 w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {entries.map((entry) => {
              const isSuspicious = suspiciousIPs.get(entry.ip_address || "") || 0;
              return (
                <tr key={entry.id} className={isSuspicious > 10 ? "bg-red-50" : ""}>
                  <td className="px-4 py-3 text-sm">
                    {new Date(entry.created_at).toLocaleString("sr-RS", {
                      day: "2-digit", month: "2-digit",
                      hour: "2-digit", minute: "2-digit", second: "2-digit",
                    })}
                  </td>
                  <td className="px-4 py-3 text-sm font-medium">
                    {ACTION_LABELS[entry.action] || entry.action}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {entry.entity_id?.slice(0, 8) || "—"}
                  </td>
                  <td className="px-4 py-3 font-mono text-sm">
                    <span className={isSuspicious > 10 ? "font-bold text-red-600" : ""}>
                      {entry.ip_address || "—"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted max-w-[200px] truncate" title={entry.user_agent || ""}>
                    {entry.user_agent ? shortenUA(entry.user_agent) : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => setExpandedId(expandedId === entry.id ? null : entry.id)}
                      className="text-muted hover:text-gray-800"
                    >
                      <Eye size={16} />
                    </button>
                  </td>
                </tr>
              );
            })}
            {entries.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-20 text-center text-muted">
                  Nema zapisa u audit logu
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Expanded detail modal */}
      {expandedId && (() => {
        const entry = entries.find((e) => e.id === expandedId);
        if (!entry) return null;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setExpandedId(null)}>
            <div className="w-full max-w-lg rounded-2xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
              <h3 className="mb-4 text-lg font-bold">Detalji zapisa</h3>
              <div className="space-y-2 text-sm">
                <div><span className="text-muted">Akcija:</span> <strong>{ACTION_LABELS[entry.action] || entry.action}</strong></div>
                <div><span className="text-muted">Vreme:</span> {new Date(entry.created_at).toLocaleString("sr-RS")}</div>
                <div><span className="text-muted">Entity:</span> {entry.entity_type} / {entry.entity_id || "—"}</div>
                <div><span className="text-muted">IP:</span> <span className="font-mono">{entry.ip_address || "—"}</span></div>
                <div><span className="text-muted">User Agent:</span> <span className="text-xs break-all">{entry.user_agent || "—"}</span></div>
                <div>
                  <span className="text-muted">Metadata:</span>
                  <pre className="mt-1 overflow-auto rounded-lg bg-gray-100 p-3 text-xs">
                    {JSON.stringify(entry.metadata, null, 2)}
                  </pre>
                </div>
              </div>
              <button
                onClick={() => setExpandedId(null)}
                className="mt-4 w-full rounded-lg border border-border py-2 font-medium hover:bg-gray-50"
              >
                Zatvori
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

function shortenUA(ua: string): string {
  if (ua.includes("Chrome")) return "Chrome " + (ua.match(/Chrome\/(\d+)/)?.[1] || "");
  if (ua.includes("Safari") && !ua.includes("Chrome")) return "Safari " + (ua.match(/Version\/(\d+)/)?.[1] || "");
  if (ua.includes("Firefox")) return "Firefox " + (ua.match(/Firefox\/(\d+)/)?.[1] || "");
  if (ua.includes("Edg")) return "Edge " + (ua.match(/Edg\/(\d+)/)?.[1] || "");
  return ua.slice(0, 30);
}
