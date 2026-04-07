"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Download, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function PwaInstall() {
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    // Check if already installed
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    // Check if iOS
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    setIsIos(ios);

    // Check if already dismissed
    if (localStorage.getItem("brzojelo-pwa-dismissed")) {
      setDismissed(true);
    }

    // Listen for install prompt
    function handlePrompt(e: Event) {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    }
    window.addEventListener("beforeinstallprompt", handlePrompt);
    return () => window.removeEventListener("beforeinstallprompt", handlePrompt);
  }, []);

  async function handleInstall() {
    if (!installEvent) return;
    await installEvent.prompt();
    const result = await installEvent.userChoice;
    if (result.outcome === "accepted") {
      setInstallEvent(null);
    }
  }

  function handleDismiss() {
    setDismissed(true);
    localStorage.setItem("brzojelo-pwa-dismissed", "1");
  }

  const pathname = usePathname();

  // Hide on admin/staff pages - only show on customer-facing pages
  const isStaffPage = pathname.startsWith("/admin") || pathname.startsWith("/kitchen") ||
    pathname.startsWith("/driver") || pathname.startsWith("/orders") ||
    pathname.startsWith("/station") || pathname.startsWith("/system-admin");

  // Already installed, dismissed, or on staff page
  if (isStandalone || dismissed || isStaffPage) return null;

  // Android/Desktop — has install event
  if (installEvent) {
    return (
      <div className="fixed bottom-20 left-4 right-4 z-50 mx-auto max-w-sm animate-[slideUp_0.3s_ease-out] rounded-2xl border border-orange-200 bg-white p-4 shadow-xl">
        <button
          onClick={handleDismiss}
          className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
        >
          <X size={18} />
        </button>
        <div className="flex items-center gap-3 mb-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-100">
            <Download size={24} className="text-orange-600" />
          </div>
          <div>
            <p className="font-bold text-sm">Instaliraj BrzoJelo</p>
            <p className="text-xs text-gray-500">Brži pristup, push obaveštenja</p>
          </div>
        </div>
        <button
          onClick={handleInstall}
          className="w-full rounded-xl bg-orange-500 py-2.5 font-bold text-white hover:bg-orange-600"
        >
          Instaliraj aplikaciju
        </button>
      </div>
    );
  }

  // iOS — show manual instructions
  if (isIos) {
    return (
      <div className="fixed bottom-20 left-4 right-4 z-50 mx-auto max-w-sm animate-[slideUp_0.3s_ease-out] rounded-2xl border border-orange-200 bg-white p-4 shadow-xl">
        <button
          onClick={handleDismiss}
          className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
        >
          <X size={18} />
        </button>
        <div className="flex items-center gap-3 mb-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-100">
            <Download size={24} className="text-orange-600" />
          </div>
          <div>
            <p className="font-bold text-sm">Instaliraj BrzoJelo</p>
            <p className="text-xs text-gray-500">Dodaj na početni ekran</p>
          </div>
        </div>
        <p className="text-sm text-gray-600">
          Klikni <strong>deli</strong> ikonu (□↑) pa <strong>&quot;Dodaj na početni ekran&quot;</strong>
        </p>
      </div>
    );
  }

  return null;
}
