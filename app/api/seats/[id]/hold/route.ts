import { NextRequest } from "next/server";
import { z } from "zod";
import { auth } from "@/src/infrastructure/auth/auth";
import { holdSeat, SeatNotFoundError, SeatUnavailableError } from "@/src/application/use-cases/HoldSeat";
import { PrismaSeatRepository } from "@/src/infrastructure/db/prisma/PrismaSeatRepository";
import { PrismaReservationRepository } from "@/src/infrastructure/db/prisma/PrismaReservationRepository";
import { PrismaOutboxRepository } from "@/src/infrastructure/db/prisma/PrismaOutboxRepository";

const paramsSchema = z.object({ id: z.string().min(1) });

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) {
    return Response.json({ error: "Invalid seat id" }, { status: 400 });
  }
  const seatId = parsed.data.id;
  const userId = (session.user as { id: string }).id;

  try {
    const reservation = await holdSeat(
      new PrismaSeatRepository(),
      new PrismaReservationRepository(),
      new PrismaOutboxRepository(),
      seatId,
      userId
    );
    return Response.json(reservation, { status: 201 });
  } catch (err) {
    if (err instanceof SeatNotFoundError) {
      return Response.json({ error: err.message }, { status: 404 });
    }
    if (err instanceof SeatUnavailableError) {
      return Response.json({ error: err.message }, { status: 409 });
    }
    throw err;
  }
}
