"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function SeatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleReserve() {
    setError("");
    setLoading(true);
    const res = await fetch(`/api/seats/${id}/hold`, { method: "POST" });
    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error ?? "Failed to hold seat");
      return;
    }

    router.push(`/payment?reservationId=${data.id}`);
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="bg-white rounded-xl shadow-sm border p-8 w-full max-w-sm text-center">
        <div className="text-6xl font-bold text-gray-800 mb-2">
          Seat
        </div>
        <p className="text-gray-500 mb-8">
          Holding a seat reserves it for 10 minutes while you complete payment.
        </p>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-md mb-4">
            {error}
          </div>
        )}

        <button
          onClick={handleReserve}
          disabled={loading}
          className="w-full bg-blue-600 text-white py-3 rounded-md font-medium hover:bg-blue-700 disabled:opacity-60 mb-3"
        >
          {loading ? "Holding seat…" : "Hold This Seat"}
        </button>
        <Link href="/" className="text-sm text-gray-500 hover:text-gray-700">
          ← Back to seats
        </Link>
      </div>
    </div>
  );
}
