"use client";

import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Fix default marker icons in Next.js
const driverIcon = new L.Icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
});

const customerIcon = new L.Icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  className: "hue-rotate-120",
});

const restaurantIcon = new L.Icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  className: "hue-rotate-60",
});

interface DeliveryMapProps {
  driverLat: number | null;
  driverLng: number | null;
  customerLat?: number | null;
  customerLng?: number | null;
  restaurantLat?: number | null;
  restaurantLng?: number | null;
  driverLabel?: string;
  customerLabel?: string;
  restaurantLabel?: string;
}

function MapAutoCenter({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], map.getZoom());
  }, [lat, lng, map]);
  return null;
}

export default function DeliveryMap({
  driverLat,
  driverLng,
  customerLat,
  customerLng,
  restaurantLat,
  restaurantLng,
  driverLabel = "Vozač",
  customerLabel = "Vaša lokacija",
  restaurantLabel = "Restoran",
}: DeliveryMapProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  // Determine center
  const centerLat = driverLat ?? customerLat ?? restaurantLat ?? 44.8176;
  const centerLng = driverLng ?? customerLng ?? restaurantLng ?? 20.4569;

  return (
    <div className="rounded-xl overflow-hidden border border-border" style={{ height: 300 }}>
      <style jsx global>{`
        .hue-rotate-120 { filter: hue-rotate(120deg); }
        .hue-rotate-60 { filter: hue-rotate(60deg); }
      `}</style>
      <MapContainer
        center={[centerLat, centerLng]}
        zoom={14}
        style={{ height: "100%", width: "100%" }}
        scrollWheelZoom={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {driverLat && driverLng && (
          <>
            <Marker position={[driverLat, driverLng]} icon={driverIcon}>
              <Popup>{driverLabel}</Popup>
            </Marker>
            <MapAutoCenter lat={driverLat} lng={driverLng} />
          </>
        )}

        {customerLat && customerLng && (
          <Marker position={[customerLat, customerLng]} icon={customerIcon}>
            <Popup>{customerLabel}</Popup>
          </Marker>
        )}

        {restaurantLat && restaurantLng && (
          <Marker position={[restaurantLat, restaurantLng]} icon={restaurantIcon}>
            <Popup>{restaurantLabel}</Popup>
          </Marker>
        )}
      </MapContainer>
    </div>
  );
}
