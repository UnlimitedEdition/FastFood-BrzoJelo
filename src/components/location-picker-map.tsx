"use client";

import { useEffect, useRef } from "react";
import { MapContainer, TileLayer, Marker, Circle, useMapEvents, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const restaurantIcon = new L.Icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
});

interface LocationPickerMapProps {
  lat: number | null;
  lng: number | null;
  radius: number;
  onClick: (lat: number, lng: number) => void;
}

function ClickHandler({ onClick }: { onClick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onClick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function FlyToLocation({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  const prevRef = useRef({ lat: 0, lng: 0 });

  useEffect(() => {
    if (prevRef.current.lat !== lat || prevRef.current.lng !== lng) {
      map.flyTo([lat, lng], Math.max(map.getZoom(), 15), { duration: 0.5 });
      prevRef.current = { lat, lng };
    }
  }, [lat, lng, map]);

  return null;
}

export default function LocationPickerMap({ lat, lng, radius, onClick }: LocationPickerMapProps) {
  const centerLat = lat ?? 44.0165;
  const centerLng = lng ?? 21.0059;
  const defaultZoom = lat ? 16 : 7; // Zoomed out to Serbia if no location set

  return (
    <MapContainer
      center={[centerLat, centerLng]}
      zoom={defaultZoom}
      style={{ height: "100%", width: "100%", cursor: "crosshair" }}
      scrollWheelZoom={true}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <ClickHandler onClick={onClick} />

      {lat && lng && (
        <>
          <FlyToLocation lat={lat} lng={lng} />
          <Marker position={[lat, lng]} icon={restaurantIcon} />
          <Circle
            center={[lat, lng]}
            radius={radius}
            pathOptions={{
              color: "#f97316",
              fillColor: "#f97316",
              fillOpacity: 0.15,
              weight: 2,
            }}
          />
        </>
      )}
    </MapContainer>
  );
}
