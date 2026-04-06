"use client";

import { useEffect, useState } from "react";
import { Moon, Sun, Monitor } from "lucide-react";

type Theme = "light" | "dark" | "system";

function applyTheme(theme: Theme) {
  if (theme === "system") {
    const isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.classList.toggle("dark", isDark);
  } else {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }
}

export function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>("system");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const saved = localStorage.getItem("brzojelo-theme") as Theme | null;
    const initial = saved || "system";
    setTheme(initial);
    applyTheme(initial);

    // Listen for system theme changes
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    function handleChange() {
      if ((localStorage.getItem("brzojelo-theme") || "system") === "system") {
        applyTheme("system");
      }
    }
    mq.addEventListener("change", handleChange);
    return () => mq.removeEventListener("change", handleChange);
  }, []);

  function cycle() {
    const order: Theme[] = ["light", "dark", "system"];
    const idx = order.indexOf(theme);
    const next = order[(idx + 1) % order.length];
    setTheme(next);
    applyTheme(next);
    localStorage.setItem("brzojelo-theme", next);
  }

  if (!mounted) return null;

  const icon = theme === "dark"
    ? <Moon size={18} className="text-blue-400" />
    : theme === "light"
    ? <Sun size={18} className="text-yellow-500" />
    : <Monitor size={18} className="text-gray-400" />;

  const label = theme === "dark" ? "Tamna" : theme === "light" ? "Svetla" : "Auto";

  return (
    <button
      onClick={cycle}
      className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition hover:bg-gray-100 dark:hover:bg-gray-800 ${className || ""}`}
      title={`Tema: ${label}. Klikni za promenu.`}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
