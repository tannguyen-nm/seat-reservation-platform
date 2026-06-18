import { listSeats } from "@/src/application/use-cases/ListSeats";
import { PrismaReservationRepository } from "@/src/infrastructure/db/prisma/PrismaReservationRepository";
import { auth } from "@/src/infrastructure/auth/auth";
import Link from "next/link";
import SeatCard from "./components/SeatCard";
import LogoutButton from "./components/LogoutButton";

export const dynamic = "force-dynamic";

export default async function Home() {
  const seats = await listSeats(new PrismaReservationRepository());
  const session = await auth();

  return (
    <main className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b px-6 py-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-900">Seat Reservation</h1>
        <div className="flex items-center gap-4">
          {session?.user ? (
            <>
              <span className="text-sm text-gray-600">{session.user.email}</span>
              <LogoutButton />
            </>
          ) : (
            <Link
              href="/auth/login"
              className="text-sm bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
            >
              Login
            </Link>
          )}
        </div>
      </nav>

      <div className="max-w-2xl mx-auto py-16 px-6">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Available Seats</h2>
        <p className="text-gray-500 mb-10">Select a seat to begin your reservation.</p>

        <div className="grid grid-cols-3 gap-6">
          {seats.map((seat) => (
            <SeatCard key={seat.id} seat={seat} isLoggedIn={!!session?.user} />
          ))}
        </div>

        <div className="mt-10 flex gap-6 text-sm text-gray-500">
          <span className="flex items-center gap-2">
            <span className="w-4 h-4 rounded-full bg-green-400 inline-block" /> Available
          </span>
          <span className="flex items-center gap-2">
            <span className="w-4 h-4 rounded-full bg-yellow-400 inline-block" /> Held (10 min)
          </span>
          <span className="flex items-center gap-2">
            <span className="w-4 h-4 rounded-full bg-red-400 inline-block" /> Reserved
          </span>
        </div>
      </div>
    </main>
  );
}
