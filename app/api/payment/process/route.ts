import { NextRequest } from "next/server";
import { z } from "zod";
import { auth } from "@/src/infrastructure/auth/auth";
import { processPayment, ReservationNotFoundError, ReservationExpiredError } from "@/src/application/use-cases/ProcessPayment";
import { PrismaReservationRepository } from "@/src/infrastructure/db/prisma/PrismaReservationRepository";
import { PrismaOutboxRepository } from "@/src/infrastructure/db/prisma/PrismaOutboxRepository";
import { MockPaymentService } from "@/src/infrastructure/payment/MockPaymentService";

const schema = z.object({
  reservationId: z.string().min(1),
  cardNumber: z.string().min(12),
  cardExpiry: z.string().regex(/^\d{2}\/\d{2}$/, "Use MM/YY format"),
  cardCvc: z.string().length(3),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  try {
    const result = await processPayment(
      new PrismaReservationRepository(),
      new PrismaOutboxRepository(),
      new MockPaymentService(),
      parsed.data
    );
    return Response.json(result, { status: result.success ? 200 : 402 });
  } catch (err) {
    if (err instanceof ReservationNotFoundError) {
      return Response.json({ error: err.message }, { status: 404 });
    }
    if (err instanceof ReservationExpiredError) {
      return Response.json({ error: err.message }, { status: 410 });
    }
    throw err;
  }
}
