"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Star } from "lucide-react";

interface DeliveryRatingProps {
  deliveryId: string;
  orderId: string;
  driverId: string;
  onSubmit?: () => void;
}

export default function DeliveryRating({ deliveryId, orderId, driverId, onSubmit }: DeliveryRatingProps) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const supabase = createClient();

  async function handleSubmit() {
    if (rating === 0) return;
    setSaving(true);

    await supabase.from("delivery_ratings").insert({
      delivery_id: deliveryId,
      order_id: orderId,
      driver_id: driverId,
      rating,
      comment: comment.trim() || null,
    });

    setSubmitted(true);
    setSaving(false);
    onSubmit?.();
  }

  if (submitted) {
    return (
      <div className="rounded-xl bg-green-50 border border-green-200 p-6 text-center">
        <div className="text-3xl mb-2">⭐</div>
        <h3 className="font-bold text-green-800">Hvala na oceni!</h3>
        <p className="text-sm text-green-600 mt-1">
          Vaša ocena pomaže da poboljšamo uslugu.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-white p-6">
      <h3 className="text-lg font-bold mb-4 text-center">Ocenite dostavu</h3>

      {/* Stars */}
      <div className="flex justify-center gap-2 mb-4">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => setRating(star)}
            onMouseEnter={() => setHover(star)}
            onMouseLeave={() => setHover(0)}
            className="transition-transform hover:scale-110"
          >
            <Star
              size={36}
              fill={(hover || rating) >= star ? "#f59e0b" : "none"}
              color={(hover || rating) >= star ? "#f59e0b" : "#d1d5db"}
              strokeWidth={1.5}
            />
          </button>
        ))}
      </div>

      {rating > 0 && (
        <p className="text-center text-sm text-muted mb-3">
          {rating === 1 ? "Loše" : rating === 2 ? "Ispod očekivanja" : rating === 3 ? "OK" : rating === 4 ? "Dobro" : "Odlično!"}
        </p>
      )}

      {/* Comment */}
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Komentar (opciono)..."
        rows={2}
        className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-brand focus:outline-none mb-3"
      />

      <button
        onClick={handleSubmit}
        disabled={rating === 0 || saving}
        className="w-full rounded-xl bg-brand py-3 font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
      >
        {saving ? "Slanje..." : "Pošalji ocenu"}
      </button>
    </div>
  );
}
