"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/toast";
import type { Customer, PromoCampaign } from "@/lib/types/database";
import { Send, Users, Star, Megaphone, Trophy } from "lucide-react";

type Tab = "loyalty" | "campaigns" | "customers";

import ModuleGate from "@/components/module-gate";

export default function MarketingPage() {
  return (
    <ModuleGate moduleKey="marketing">
      <MarketingContent />
    </ModuleGate>
  );
}

function MarketingContent() {
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("customers");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [campaigns, setCampaigns] = useState<PromoCampaign[]>([]);
  const [loading, setLoading] = useState(true);

  // Campaign form
  const [message, setMessage] = useState("");
  const [channel, setChannel] = useState<"sms" | "viber">("sms");
  const [segment, setSegment] = useState("all");
  const [sending, setSending] = useState(false);

  // Loyalty settings
  const [rsdPerPoint, setRsdPerPoint] = useState(1000);
  const [rewardThreshold, setRewardThreshold] = useState(10);

  const supabase = createClient();
  const { showToast } = useToast();

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: restaurant } = await supabase
        .from("restaurants")
        .select("id, settings")
        .eq("owner_id", user.id)
        .single();
      if (restaurant) {
        setRestaurantId(restaurant.id);
        const settings = restaurant.settings as Record<string, unknown>;
        if (settings.rsdPerPoint) setRsdPerPoint(settings.rsdPerPoint as number);
        if (settings.rewardThreshold) setRewardThreshold(settings.rewardThreshold as number);
      }
    }
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!restaurantId) return;
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId]);

  async function loadData() {
    setLoading(true);
    const [{ data: custs }, { data: camps }] = await Promise.all([
      supabase
        .from("customers")
        .select("*")
        .eq("restaurant_id", restaurantId!)
        .order("points", { ascending: false }),
      supabase
        .from("promo_campaigns")
        .select("*")
        .eq("restaurant_id", restaurantId!)
        .order("created_at", { ascending: false }),
    ]);
    if (custs) setCustomers(custs);
    if (camps) setCampaigns(camps);
    setLoading(false);
  }

  async function saveLoyaltySettings() {
    if (!restaurantId) return;
    await supabase
      .from("restaurants")
      .update({
        settings: { rsdPerPoint, rewardThreshold },
      })
      .eq("id", restaurantId);
    showToast("Podešavanja sačuvana!");
  }

  async function createCampaign() {
    if (!restaurantId || !message.trim()) return;
    setSending(true);

    // Save campaign
    await supabase.from("promo_campaigns").insert({
      restaurant_id: restaurantId,
      message: message.trim(),
      channel,
      target_segment: segment,
      sent_at: new Date().toISOString(),
    });

    // In production, here you would call Infobip API to send SMS/Viber
    // For now, just save the campaign record

    setMessage("");
    await loadData();
    setSending(false);
    showToast(`Kampanja kreirana! Poruka za ${channel.toUpperCase()} → "${segment}"`, "success");
  }

  const totalCustomers = customers.length;
  const vipCustomers = customers.filter((c) => c.points >= rewardThreshold).length;
  const totalPoints = customers.reduce((s, c) => s + c.points, 0);

  if (loading && !restaurantId) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-muted">Učitavanje...</div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <h1 className="mb-6 text-2xl font-bold">Marketing & Lojalnost</h1>

      {/* Stats */}
      <div className="mb-6 grid grid-cols-3 gap-4">
        <div className="rounded-xl border border-border bg-white p-4">
          <div className="flex items-center gap-2 text-sm text-muted">
            <Users size={16} />
            Kupci
          </div>
          <div className="mt-1 text-2xl font-bold">{totalCustomers}</div>
        </div>
        <div className="rounded-xl border border-border bg-white p-4">
          <div className="flex items-center gap-2 text-sm text-muted">
            <Trophy size={16} />
            VIP kupci
          </div>
          <div className="mt-1 text-2xl font-bold">{vipCustomers}</div>
        </div>
        <div className="rounded-xl border border-border bg-white p-4">
          <div className="flex items-center gap-2 text-sm text-muted">
            <Star size={16} />
            Ukupno bodova
          </div>
          <div className="mt-1 text-2xl font-bold">{totalPoints.toLocaleString("sr-RS")}</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex gap-1 rounded-lg border border-border p-1">
        {(
          [
            { value: "customers", label: "Kupci", icon: Users },
            { value: "campaigns", label: "Kampanje", icon: Megaphone },
            { value: "loyalty", label: "Podešavanja", icon: Star },
          ] as const
        ).map((t) => (
          <button
            key={t.value}
            onClick={() => setTab(t.value)}
            className={`flex flex-1 items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition ${
              tab === t.value ? "bg-brand text-white" : "hover:bg-gray-50"
            }`}
          >
            <t.icon size={16} />
            {t.label}
          </button>
        ))}
      </div>

      {/* Customers tab */}
      {tab === "customers" && (
        <div className="space-y-2">
          {customers.length === 0 ? (
            <p className="py-20 text-center text-muted">
              Nema registrovanih kupaca. Kupci se automatski dodaju kad ostave telefon pri narudžbini.
            </p>
          ) : (
            customers.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-xl border border-border bg-white p-4"
              >
                <div>
                  <div className="font-medium">{c.name || c.phone}</div>
                  <div className="text-sm text-muted">{c.phone}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-sm font-semibold ${
                      c.points >= rewardThreshold
                        ? "bg-yellow-100 text-yellow-700"
                        : "bg-gray-100 text-gray-700"
                    }`}
                  >
                    {c.points >= rewardThreshold && "⭐ "}
                    {c.points} bodova
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Campaigns tab */}
      {tab === "campaigns" && (
        <div>
          {/* New campaign */}
          <div className="mb-6 rounded-xl border border-border bg-white p-6">
            <h3 className="mb-4 font-semibold">Nova kampanja</h3>
            <div className="space-y-3">
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Poruka (npr. Danas 20% popust na sve burgere! 🍔)"
                rows={3}
                className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-sm font-medium">Kanal</label>
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as "sms" | "viber")}
                    className="w-full rounded-lg border border-border px-4 py-2"
                  >
                    <option value="sms">SMS</option>
                    <option value="viber">Viber</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">Segment</label>
                  <select
                    value={segment}
                    onChange={(e) => setSegment(e.target.value)}
                    className="w-full rounded-lg border border-border px-4 py-2"
                  >
                    <option value="all">Svi kupci ({totalCustomers})</option>
                    <option value="vip">VIP kupci ({vipCustomers})</option>
                    <option value="inactive">Neaktivni (30+ dana)</option>
                  </select>
                </div>
              </div>
              <button
                onClick={createCampaign}
                disabled={sending || !message.trim()}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand py-3 font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
              >
                <Send size={18} />
                {sending ? "Slanje..." : "Pošalji kampanju"}
              </button>
            </div>
          </div>

          {/* Past campaigns */}
          <h3 className="mb-3 font-semibold">Prethodne kampanje</h3>
          <div className="space-y-2">
            {campaigns.length === 0 ? (
              <p className="py-10 text-center text-muted">Nema kampanja</p>
            ) : (
              campaigns.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-border bg-white p-4"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-medium">{c.message}</p>
                      <div className="mt-1 flex gap-3 text-sm text-muted">
                        <span className="rounded bg-gray-100 px-2 py-0.5 text-xs font-medium uppercase">
                          {c.channel}
                        </span>
                        <span>Segment: {c.target_segment}</span>
                      </div>
                    </div>
                    <span className="text-sm text-muted">
                      {c.sent_at
                        ? new Date(c.sent_at).toLocaleDateString("sr-RS")
                        : "Nacrt"}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Loyalty settings tab */}
      {tab === "loyalty" && (
        <div className="rounded-xl border border-border bg-white p-6">
          <h3 className="mb-4 font-semibold">Podešavanja loyalty programa</h3>
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium">
                Koliko RSD za 1 bod?
              </label>
              <input
                type="number"
                value={rsdPerPoint}
                onChange={(e) => setRsdPerPoint(parseInt(e.target.value) || 100)}
                min={100}
                step={100}
                className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none"
              />
              <p className="mt-1 text-sm text-muted">
                Npr. ako je 1000, kupac dobija 1 bod na svakih 1000 RSD potroše.
                Narudžbina od 2500 RSD = 2 boda.
              </p>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">
                Prag za nagradu (broj bodova)
              </label>
              <input
                type="number"
                value={rewardThreshold}
                onChange={(e) => setRewardThreshold(parseInt(e.target.value) || 10)}
                min={1}
                step={1}
                className="w-full rounded-lg border border-border px-4 py-2 focus:border-brand focus:outline-none"
              />
              <p className="mt-1 text-sm text-muted">
                Kad kupac skupi {rewardThreshold} bodova ({(rsdPerPoint * rewardThreshold).toLocaleString("sr-RS")} RSD ukupne potrošnje), dobija nagradu.
              </p>
            </div>

            {/* Preview */}
            <div className="rounded-lg bg-gray-50 p-4 text-sm">
              <p className="font-semibold mb-2">Primer:</p>
              <ul className="space-y-1 text-muted">
                <li>Narudžbina od 1500 RSD = <strong>{Math.floor(1500 / rsdPerPoint)}</strong> bod(ova)</li>
                <li>Narudžbina od 3000 RSD = <strong>{Math.floor(3000 / rsdPerPoint)}</strong> bod(ova)</li>
                <li>Nagrada na <strong>{rewardThreshold}</strong> bodova = <strong>{(rsdPerPoint * rewardThreshold).toLocaleString("sr-RS")} RSD</strong> ukupne potrošnje</li>
              </ul>
            </div>

            <button
              onClick={saveLoyaltySettings}
              className="rounded-lg bg-brand px-6 py-2 font-semibold text-white hover:bg-brand-dark"
            >
              Sačuvaj podešavanja
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
