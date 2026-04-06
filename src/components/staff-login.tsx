"use client";

import { useState, useEffect } from "react";
import { verifyStaffPin, saveStaffSession, fetchStaffList, type StaffSession, type StaffListItem } from "@/lib/staff-auth";
import { ChevronLeft, User } from "lucide-react";

interface StaffLoginProps {
  role: "kitchen" | "reception";
  title: string;
  emoji: string;
  onLogin: (session: StaffSession) => void;
}

export default function StaffLogin({ role, title, emoji, onLogin }: StaffLoginProps) {
  const [staffList, setStaffList] = useState<StaffListItem[]>([]);
  const [selectedStaff, setSelectedStaff] = useState<StaffListItem | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [loadingList, setLoadingList] = useState(true);

  useEffect(() => {
    async function load() {
      const list = await fetchStaffList(role);
      setStaffList(list);
      setLoadingList(false);
    }
    load();
  }, [role]);

  async function handleLogin() {
    if (!selectedStaff) return;
    if (pin.length < 4) {
      setError("PIN mora imati najmanje 4 cifre");
      return;
    }
    setChecking(true);
    setError("");

    const session = await verifyStaffPin(pin, role, selectedStaff.id);
    if (!session) {
      setError("Pogrešan PIN");
      setChecking(false);
      return;
    }

    saveStaffSession(session);
    onLogin(session);
  }

  function handleBack() {
    setSelectedStaff(null);
    setPin("");
    setError("");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-900 px-4">
      <div className="w-full max-w-sm rounded-2xl bg-gray-800 p-8 text-center">
        <div className="text-5xl mb-2">{emoji}</div>
        <h1 className="text-2xl font-bold text-white">{title}</h1>

        {/* Step 1: Pick your name */}
        {!selectedStaff && (
          <>
            <p className="mt-2 mb-6 text-sm text-gray-400">Ko radi danas?</p>

            {loadingList ? (
              <div className="py-8 text-gray-500">Učitavanje...</div>
            ) : staffList.length === 0 ? (
              <div className="py-8 text-gray-500">
                <p>Nema registrovanih radnika.</p>
                <p className="text-xs mt-2">Dodajte osoblje u Admin panelu.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {staffList.map((staff) => (
                  <button
                    key={staff.id}
                    onClick={() => setSelectedStaff(staff)}
                    className="flex w-full items-center gap-3 rounded-xl bg-gray-700 px-4 py-3 text-left transition hover:bg-gray-600"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-500 text-lg font-bold text-white">
                      {staff.name.charAt(0).toUpperCase()}
                    </div>
                    <span className="text-lg font-semibold text-white">{staff.name}</span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {/* Step 2: Enter PIN */}
        {selectedStaff && (
          <>
            <div className="mt-4 mb-2 flex items-center justify-center gap-2">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-orange-500 text-xl font-bold text-white">
                {selectedStaff.name.charAt(0).toUpperCase()}
              </div>
            </div>
            <p className="text-lg font-semibold text-white mb-1">{selectedStaff.name}</p>
            <p className="text-sm text-gray-400 mb-4">Unesite PIN za pristup</p>

            <input
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, "").slice(0, 6));
                setError("");
              }}
              placeholder="PIN"
              autoComplete="current-password"
              className="w-full rounded-xl bg-gray-700 px-4 py-3 text-center text-2xl tracking-[0.5em] text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500"
              onKeyDown={(e) => e.key === "Enter" && handleLogin()}
              autoFocus
            />

            {error && (
              <p className="mt-3 text-sm text-red-400">{error}</p>
            )}

            <button
              onClick={handleLogin}
              disabled={checking || pin.length < 4}
              className="mt-4 w-full rounded-xl bg-orange-500 py-3 text-lg font-bold text-white hover:bg-orange-600 disabled:opacity-50"
            >
              {checking ? "Provera..." : "Pristupi"}
            </button>

            <button
              onClick={handleBack}
              className="mt-3 flex w-full items-center justify-center gap-1 text-sm text-gray-400 hover:text-white"
            >
              <ChevronLeft size={16} />
              Nazad na izbor
            </button>
          </>
        )}
      </div>
    </div>
  );
}
