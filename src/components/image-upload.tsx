"use client";

import { useState, useRef } from "react";
import { Upload, X, Loader2 } from "lucide-react";

interface ImageUploadProps {
  value: string | null;
  onChange: (url: string) => void;
}

export default function ImageUpload({ value, onChange }: ImageUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    if (!file.type.startsWith("image/")) {
      setError("Samo slike (JPG, PNG, WebP)");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Maksimalno 5MB");
      return;
    }

    setUploading(true);
    setError("");

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Upload neuspešan");
      } else {
        onChange(data.url);
      }
    } catch {
      setError("Greška pri upload-u");
    }
    setUploading(false);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  }

  if (value) {
    return (
      <div className="relative">
        <img src={value} alt="Slika stavke" className="w-full h-40 rounded-lg object-cover" />
        <button
          type="button"
          onClick={() => onChange("")}
          className="absolute top-2 right-2 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
        >
          <X size={16} />
        </button>
      </div>
    );
  }

  return (
    <div>
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed py-8 transition ${
          dragOver
            ? "border-brand bg-brand/5"
            : "border-border dark:border-gray-600 hover:border-gray-400 dark:hover:border-gray-500"
        }`}
      >
        {uploading ? (
          <>
            <Loader2 size={24} className="animate-spin text-brand mb-2" />
            <p className="text-sm text-muted">Upload u toku...</p>
          </>
        ) : (
          <>
            <Upload size={24} className="text-muted mb-2" />
            <p className="text-sm font-medium">Kliknite ili prevucite sliku</p>
            <p className="text-xs text-muted mt-1">JPG, PNG, WebP — max 5MB</p>
          </>
        )}
      </div>
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handleInputChange} />
      {error && <p className="mt-1 text-sm text-red-500">{error}</p>}
    </div>
  );
}
