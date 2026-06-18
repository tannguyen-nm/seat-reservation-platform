"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

function SuccessContent() {
  const params = useSearchParams();
  const reservationId = params.get("reservationId");

  return (
    <div className="text-center">
      <div className="text-6xl mb-4">✓</div>
      <h1 className="text-2xl font-bold text-green-700 mb-2">Payment Received!</h1>
      <p className="text-gray-500 text-sm mb-2">
        Your payment was successful. Your seat reservation is being confirmed.
      </p>
      {reservationId && (
        <p className="text-xs text-gray-400 mb-6">
          Confirmation ref: {reservationId.slice(0, 8)}…
        </p>
      )}
      <Link
        href="/"
        className="inline-block px-6 py-2.5 rounded-md text-sm font-medium text-white bg-green-600 hover:bg-green-700"
      >
        View All Seats
      </Link>
    </div>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="bg-white rounded-xl shadow-sm border p-10 w-full max-w-sm">
        <Suspense>
          <SuccessContent />
        </Suspense>
      </div>
    </div>
  );
}
