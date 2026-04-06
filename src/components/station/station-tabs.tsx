"use client";

import { useState, useEffect } from "react";
import type { StationView } from "@/lib/types/database";
import { VIEW_LABELS, VIEW_ICONS } from "@/lib/station-presets";
import KitchenPanel from "./kitchen-panel";
import OrdersPanel from "./orders-panel";
import PickupPanel from "./pickup-panel";
import DriverPanel from "./driver-panel";

interface StationTabsProps {
  views: StationView[];
  restaurantId: string;
  restaurantName: string;
}

export default function StationTabs({ views, restaurantId, restaurantName }: StationTabsProps) {
  const [activeTab, setActiveTab] = useState<StationView>(views[0]);

  // Keyboard shortcuts: press 1-4 to switch tabs (only when not typing in an input)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key >= "1" && e.key <= "4" && !e.ctrlKey && !e.altKey && !e.metaKey) {
        const idx = parseInt(e.key) - 1;
        if (idx < views.length) {
          e.preventDefault();
          setActiveTab(views[idx]);
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [views]);

  // If only one view, render it directly without tabs
  if (views.length === 1) {
    return renderPanel(views[0], restaurantId, restaurantName);
  }

  return (
    <div className="flex flex-col h-screen">
      {/* Tab bar */}
      <div className="flex border-b border-gray-700 bg-gray-800">
        {views.map((view, idx) => (
          <button
            key={view}
            onClick={() => setActiveTab(view)}
            className={`flex items-center gap-2 px-6 py-3 text-sm font-semibold transition-colors ${
              activeTab === view
                ? "border-b-2 border-orange-500 bg-gray-900 text-white"
                : "text-gray-400 hover:bg-gray-750 hover:text-gray-200"
            }`}
          >
            <span>{VIEW_ICONS[view]}</span>
            <span>{VIEW_LABELS[view]}</span>
            <kbd className="ml-2 hidden rounded bg-gray-700 px-1.5 py-0.5 text-xs text-gray-400 md:inline">
              {idx + 1}
            </kbd>
          </button>
        ))}
      </div>

      {/* Panel content - all tabs stay mounted for real-time updates */}
      <div className="flex-1 overflow-auto">
        {views.map((view) => (
          <div key={view} className={activeTab === view ? "block" : "hidden"}>
            {renderPanel(view, restaurantId, restaurantName)}
          </div>
        ))}
      </div>
    </div>
  );
}

function renderPanel(view: StationView, restaurantId: string, restaurantName: string) {
  switch (view) {
    case "kitchen":
      return <KitchenPanel restaurantId={restaurantId} />;
    case "orders":
      return <OrdersPanel restaurantId={restaurantId} restaurantName={restaurantName} />;
    case "pickup":
      return <PickupPanel restaurantId={restaurantId} />;
    case "driver":
      return <DriverPanel restaurantId={restaurantId} driverId={null} enableGps={false} />;
  }
}
