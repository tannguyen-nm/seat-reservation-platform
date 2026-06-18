"use client";

import Link from "next/link";

export default function CheckoutCancelPage() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="bg-white rounded-xl shadow-sm border p-10 w-full max-w-sm text-center">
        <div className="text-6xl mb-4">✗</div>
        <h1 className="text-2xl font-bold text-gray-700 mb-2">Payment Cancelled</h1>
        <p className="text-gray-500 text-sm mb-6">
          Your payment was not completed. Your seat hold will expire automatically if not retried.
        </p>
        <Link
          href="/"
          className="inline-block px-6 py-2.5 rounded-md text-sm font-medium text-white bg-blue-600 hover:bg-blue-700"
        >
          Back to Seats
        </Link>
      </div>
    </div>
  );
}
