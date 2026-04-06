"use client";

import { useEffect, useState, useCallback } from "react";
import dynamic from "next/dynamic";
import { MapPin, Crosshair, Minus, Plus } from "lucide-react";

// Lazy load map to avoid SSR issues
const MapComponent = dynamic(() => import("./location-picker-map"), { ssr: false });

interface LocationPickerProps {
  lat: number | null;
  lng: number | null;
  radius: number;
  onLocationChange: (lat: number, lng: number) => void;
  onRadiusChange: (radius: number) => void;
}

export default function LocationPicker({
  lat,
  lng,
  radius,
  onLocationChange,
  onRadiusChange,
}: LocationPickerProps) {
  const [detecting, setDetecting] = useState(false);
  const [error, setError] = useState("");
  const [address, setAddress] = useState("");

  // Reverse geocode to show address
  useEffect(() => {
    if (!lat || !lng) return;
    async function reverseGeocode() {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
          { headers: { "Accept-Language": "sr" } }
        );
        const data = await res.json();
        if (data.display_name) {
          setAddress(data.display_name);
        }
      } catch {
        // Silent fail - address is nice-to-have
      }
    }
    reverseGeocode();
  }, [lat, lng]);

  // Auto-detect GPS location
  function detectLocation() {
    if (!("geolocation" in navigator)) {
      setError("GPS nije dostupan na ovom uređaju");
      return;
    }
    setDetecting(true);
    setError("");

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onLocationChange(
          Math.round(pos.coords.latitude * 10000) / 10000,
          Math.round(pos.coords.longitude * 10000) / 10000
        );
        setDetecting(false);
      },
      (err) => {
        setError(
          err.code === 1
            ? "Lokacija odbijena. Dozvolite pristup u podešavanjima browsera."
            : "Nije moguće odrediti lokaciju. Pokušajte ponovo."
        );
        setDetecting(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  const handleMapClick = useCallback(
    (newLat: number, newLng: number) => {
      onLocationChange(
        Math.round(newLat * 10000) / 10000,
        Math.round(newLng * 10000) / 10000
      );
    },
    [onLocationChange]
  );

  return (
    <div className="space-y-3">
      {/* Map */}
      <div className="rounded-xl overflow-hidden border border-border" style={{ height: 350 }}>
        <MapComponent
          lat={lat}
          lng={lng}
          radius={radius}
          onClick={handleMapClick}
        />
      </div>

      {/* Controls */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={detectLocation}
          disabled={detecting}
          className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-brand py-2.5 font-medium text-white hover:bg-brand-dark disabled:opacity-50"
        >
          <Crosshair size={18} className={detecting ? "animate-spin" : ""} />
          {detecting ? "Tražim lokaciju..." : "Pronađi moju lokaciju"}
        </button>
      </div>

      {error && (
        <p className="text-sm text-red-500">{error}</p>
      )}

      {/* Address display */}
      {address && (
        <div className="flex items-start gap-2 rounded-lg bg-green-50 border border-green-200 px-3 py-2">
          <MapPin size={16} className="mt-0.5 shrink-0 text-green-600" />
          <p className="text-sm text-green-700">{address}</p>
        </div>
      )}

      {/* Coordinates display */}
      {lat && lng && (
        <div className="flex gap-3 text-xs text-muted">
          <span>Lat: {lat}</span>
          <span>Lng: {lng}</span>
        </div>
      )}

      {/* Radius slider */}
      <div>
        <label className="mb-2 flex items-center justify-between text-sm font-medium">
          <span>Geofence radijus — za prepoznavanje "u lokalu"</span>
          <span className="rounded-full bg-brand/10 px-2 py-0.5 text-xs font-bold text-brand">{radius}m</span>
        </label>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onRadiusChange(Math.max(10, radius - 10))}
            className="rounded-lg border border-border p-1.5 hover:bg-gray-50"
          >
            <Minus size={16} />
          </button>
          <input
            type="range"
            min={10}
            max={500}
            step={10}
            value={radius}
            onChange={(e) => onRadiusChange(parseInt(e.target.value))}
            className="flex-1 accent-brand"
          />
          <button
            type="button"
            onClick={() => onRadiusChange(Math.min(500, radius + 10))}
            className="rounded-lg border border-border p-1.5 hover:bg-gray-50"
          >
            <Plus size={16} />
          </button>
        </div>
        <p className="mt-1 text-xs text-muted">
          Krug na mapi prikazuje zonu "na mestu" za naručivanje sa stola
        </p>
      </div>

      {!lat && !lng && (
        <div className="rounded-lg bg-yellow-50 border border-yellow-200 px-3 py-2 text-sm text-yellow-700">
          Kliknite na mapu ili koristite dugme "Pronađi moju lokaciju" da postavite poziciju restorana.
        </div>
      )}
    </div>
  );
}
