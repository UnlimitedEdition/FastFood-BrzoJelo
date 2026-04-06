"use client";

import { useState } from "react";
import { verifyStaffPin, saveStaffSession, type StaffSession } from "@/lib/staff-auth";

interface StaffLoginProps {
  role: "kitchen" | "reception";
  title: string;
  emoji: string;
  onLogin: (session: StaffSession) => void;
}

export default function StaffLogin({ role, title, emoji, onLogin }: StaffLoginProps) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);

  async function handleLogin() {
    if (pin.length < 4) {
      setError("PIN mora imati najmanje 4 cifre");
      return;
    }
    setChecking(true);
    setError("");

    const session = await verifyStaffPin(pin, role);
    if (!session) {
      setError("Pogrešan PIN");
      setChecking(false);
      return;
    }

    saveStaffSession(session);
    onLogin(session);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-900 px-4">
      <div className="w-full max-w-sm space-y-6 rounded-2xl bg-gray-800 p-8 text-center">
        <div className="text-5xl">{emoji}</div>
        <h1 className="text-2xl font-bold text-white">{title}</h1>
        <p className="text-sm text-gray-400">Unesite PIN za pristup</p>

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
          <p className="text-sm text-red-400">{error}</p>
        )}

        <button
          onClick={handleLogin}
          disabled={checking || pin.length < 4}
          className="w-full rounded-xl bg-orange-500 py-3 text-lg font-bold text-white hover:bg-orange-600 disabled:opacity-50"
        >
          {checking ? "Provera..." : "Pristupi"}
        </button>
      </div>
    </div>
  );
}
