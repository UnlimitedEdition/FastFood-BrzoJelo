"use client";

import { useState, useRef } from "react";
import { Camera, Check, RotateCcw } from "lucide-react";

interface DeliveryPhotoProps {
  onPhotoTaken: (blob: Blob) => void;
  disabled?: boolean;
}

export default function DeliveryPhoto({ onPhotoTaken, disabled }: DeliveryPhotoProps) {
  const [photo, setPhoto] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [error, setError] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  async function startCamera() {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
    } catch {
      setError("Nije moguće pristupiti kameri. Proverite dozvole.");
    }
  }

  function takePhoto() {
    if (!videoRef.current) return;
    const canvas = document.createElement("canvas");
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(videoRef.current, 0, 0);

    canvas.toBlob((blob) => {
      if (blob) {
        setPhoto(canvas.toDataURL("image/jpeg", 0.8));
        onPhotoTaken(blob);
        stopCamera();
      }
    }, "image/jpeg", 0.8);
  }

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }

  function retake() {
    setPhoto(null);
    startCamera();
  }

  if (photo) {
    return (
      <div className="space-y-2">
        <div className="relative rounded-xl overflow-hidden">
          <img src={photo} alt="Foto dokaz" className="w-full rounded-xl" />
          <div className="absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-green-500 text-white">
            <Check size={16} />
          </div>
        </div>
        <button
          type="button"
          onClick={retake}
          disabled={disabled}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-gray-600 py-2 text-sm text-gray-300 hover:bg-gray-800"
        >
          <RotateCcw size={16} />
          Ponovi sliku
        </button>
      </div>
    );
  }

  if (cameraActive) {
    return (
      <div className="space-y-2">
        <div className="rounded-xl overflow-hidden bg-black">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full"
          />
        </div>
        <button
          type="button"
          onClick={takePhoto}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 py-3 font-bold text-white hover:bg-orange-600"
        >
          <Camera size={20} />
          Slikaj
        </button>
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={startCamera}
        disabled={disabled}
        className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-600 py-6 text-gray-400 hover:border-orange-500 hover:text-orange-400"
      >
        <Camera size={24} />
        <span>Slikaj dokaz dostave</span>
      </button>
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
    </div>
  );
}
