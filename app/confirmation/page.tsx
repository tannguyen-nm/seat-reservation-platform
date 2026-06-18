"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

function ConfirmationContent() {
  const params = useSearchParams();
  const status = params.get("status");
  const error = params.get("error");
  const reservationId = params.get("reservationId");

  const success = status === "success";

  return (
    <div className="text-center">
      <div className={`text-6xl mb-4`}>{success ? "✓" : "✗"}</div>
      <h1 className={`text-2xl font-bold mb-2 ${success ? "text-green-700" : "text-red-700"}`}>
        {success ? "Reservation Confirmed!" : "Payment Failed"}
      </h1>
      <p className="text-gray-500 text-sm mb-6">
        {success
          ? `Your seat has been reserved. Confirmation: ${reservationId?.slice(0, 8)}…`
          : error ?? "Your payment could not be processed."}
      </p>
      {!success && (
        <p className="text-sm text-gray-500 mb-6">
          Your seat has been released and is available again.
        </p>
      )}
      <Link
        href="/"
        className={`inline-block px-6 py-2.5 rounded-md text-sm font-medium text-white ${
          success ? "bg-green-600 hover:bg-green-700" : "bg-blue-600 hover:bg-blue-700"
        }`}
      >
        {success ? "View All Seats" : "Try Another Seat"}
      </Link>
    </div>
  );
}

export default function ConfirmationPage() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="bg-white rounded-xl shadow-sm border p-10 w-full max-w-sm">
        <Suspense>
          <ConfirmationContent />
        </Suspense>
      </div>
    </div>
  );
}
