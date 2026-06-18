import Stripe from "stripe";
import type { ICheckoutService, CreateCheckoutInput, CreateCheckoutResult } from "@/src/domain/ports/ICheckoutService";
import { env } from "@/src/infrastructure/env";

export class StripeCheckoutService implements ICheckoutService {
  private stripe: Stripe;

  constructor() {
    this.stripe = new Stripe(env.STRIPE_SECRET_KEY);
  }

  async createSession(input: CreateCheckoutInput): Promise<CreateCheckoutResult> {
    const session = await this.stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: { name: "Event Seat Reservation" },
            unit_amount: input.amount,
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      metadata: {
        reservationId: input.reservationId,
        seatId: input.seatId,
        userId: input.userId,
      },
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
    });

    if (!session.url) throw new Error("Stripe did not return a checkout URL");

    return { checkoutUrl: session.url, sessionId: session.id };
  }
}
