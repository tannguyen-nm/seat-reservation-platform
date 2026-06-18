import { NextRequest } from "next/server";
import { z } from "zod";
import { auth } from "@/src/infrastructure/auth/auth";
import { createCheckout, ReservationNotFoundError, ReservationExpiredError, UnauthorizedError } from "@/src/application/use-cases/CreateCheckout";
import { PrismaReservationRepository } from "@/src/infrastructure/db/prisma/PrismaReservationRepository";
import { StripeCheckoutService } from "@/src/infrastructure/payment/StripeCheckoutService";

export const runtime = "nodejs";

const schema = z.object({
  reservationId: z.string().min(1),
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

  const userId = (session.user as { id: string }).id;
  const origin = req.nextUrl.origin;

  try {
    const result = await createCheckout(
      new PrismaReservationRepository(),
      new StripeCheckoutService(),
      {
        reservationId: parsed.data.reservationId,
        userId,
        successUrl: `${origin}/checkout/success?reservationId=${parsed.data.reservationId}`,
        cancelUrl: `${origin}/checkout/cancel?reservationId=${parsed.data.reservationId}`,
      }
    );
    return Response.json({ checkoutUrl: result.checkoutUrl });
  } catch (err) {
    if (err instanceof ReservationNotFoundError) {
      return Response.json({ error: err.message }, { status: 404 });
    }
    if (err instanceof ReservationExpiredError) {
      return Response.json({ error: err.message }, { status: 410 });
    }
    if (err instanceof UnauthorizedError) {
      return Response.json({ error: err.message }, { status: 403 });
    }
    if (err instanceof Error && err.message.includes("Stripe")) {
      return Response.json({ error: "Payment provider error" }, { status: 502 });
    }
    throw err;
  }
}
