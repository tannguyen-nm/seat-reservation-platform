"use client";

import Link from "next/link";
import type { SeatWithStatus } from "@/src/domain/entities/Seat";

const STATUS_STYLES = {
  AVAILABLE: "bg-green-50 border-green-300 hover:border-green-500 cursor-pointer",
  HELD: "bg-yellow-50 border-yellow-300 cursor-not-allowed",
  RESERVED: "bg-red-50 border-red-300 cursor-not-allowed",
};

const STATUS_DOT = {
  AVAILABLE: "bg-green-400",
  HELD: "bg-yellow-400",
  RESERVED: "bg-red-400",
};

const STATUS_LABEL = {
  AVAILABLE: "Available",
  HELD: "Held",
  RESERVED: "Reserved",
};

export default function SeatCard({
  seat,
  isLoggedIn,
}: {
  seat: SeatWithStatus;
  isLoggedIn: boolean;
}) {
  const card = (
    <div
      className={`border-2 rounded-xl p-6 text-center transition-all ${STATUS_STYLES[seat.status]}`}
    >
      <div className="text-4xl font-bold text-gray-800 mb-3">{seat.number}</div>
      <div className="flex items-center justify-center gap-2 text-sm text-gray-600">
        <span className={`w-2.5 h-2.5 rounded-full ${STATUS_DOT[seat.status]}`} />
        {STATUS_LABEL[seat.status]}
      </div>
      {seat.status === "AVAILABLE" && (
        <div className="mt-3 text-xs text-blue-600 font-medium">
          {isLoggedIn ? "Click to reserve" : "Login to reserve"}
        </div>
      )}
    </div>
  );

  if (seat.status !== "AVAILABLE") return card;

  const href = isLoggedIn ? `/seats/${seat.id}` : `/auth/login?callbackUrl=/seats/${seat.id}`;
  return <Link href={href}>{card}</Link>;
}
