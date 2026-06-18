import { listSeats } from "@/src/application/use-cases/ListSeats";
import { PrismaReservationRepository } from "@/src/infrastructure/db/prisma/PrismaReservationRepository";

export async function GET() {
  const seats = await listSeats(new PrismaReservationRepository());
  return Response.json(seats);
}
