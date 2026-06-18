"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

function CheckoutForm() {
  const params = useSearchParams();
  const reservationId = params.get("reservationId") ?? "";
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleCheckout() {
    if (!reservationId) {
      setError("Missing reservation. Please select a seat first.");
      return;
    }
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reservationId }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Failed to create checkout session.");
        setLoading(false);
        return;
      }

      window.location.href = data.checkoutUrl;
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-md">
          {error}
        </div>
      )}

      <div className="bg-gray-50 border border-gray-200 rounded-md px-4 py-3 text-sm text-gray-600">
        <div className="flex justify-between">
          <span>Seat reservation</span>
          <span className="font-medium text-gray-900">$10.00</span>
        </div>
        <div className="text-xs text-gray-400 mt-1">
          Your seat is held for 10 minutes
        </div>
      </div>

      <button
        onClick={handleCheckout}
        disabled={loading || !reservationId}
        className="w-full bg-blue-600 text-white py-3 rounded-md font-medium hover:bg-blue-700 disabled:opacity-60 flex items-center justify-center gap-2"
      >
        {loading ? "Redirecting to Stripe…" : "Pay with Stripe"}
      </button>

      <Link href="/" className="block text-center text-sm text-gray-500 hover:text-gray-700">
        Cancel and release seat
      </Link>
    </div>
  );
}

export default function PaymentPage() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="bg-white rounded-xl shadow-sm border p-8 w-full max-w-sm">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Complete Payment</h1>
        <p className="text-sm text-gray-500 mb-6">
          You will be redirected to Stripe to complete your payment securely.
        </p>
        <Suspense>
          <CheckoutForm />
        </Suspense>
      </div>
    </div>
  );
}
