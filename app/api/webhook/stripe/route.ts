import { NextRequest } from "next/server";
import Stripe from "stripe";
import { env } from "@/src/infrastructure/env";
import { confirmReservation } from "@/src/application/use-cases/ConfirmReservation";
import { PrismaReservationRepository } from "@/src/infrastructure/db/prisma/PrismaReservationRepository";

export const runtime = "nodejs";

const stripe = new Stripe(env.STRIPE_SECRET_KEY);

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const sig = req.headers.get("stripe-signature") ?? "";

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, sig, env.STRIPE_WEBHOOK_SECRET);
  } catch {
    return Response.json({ error: "Invalid Stripe signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const { reservationId, userId } = session.metadata ?? {};

    if (!reservationId || !userId) {
      return Response.json({ error: "Missing metadata" }, { status: 400 });
    }

    const stripePaymentId =
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : session.id;

    await confirmReservation(new PrismaReservationRepository(), {
      reservationId,
      stripeSessionId: session.id,
      stripePaymentId,
    });
  }

  return Response.json({ received: true });
}
