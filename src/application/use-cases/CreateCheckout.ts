import type { IReservationRepository } from "@/src/domain/ports/IReservationRepository";
import type { ICheckoutService } from "@/src/domain/ports/ICheckoutService";

export class ReservationNotFoundError extends Error {
  constructor() {
    super("Reservation not found");
    this.name = "ReservationNotFoundError";
  }
}

export class ReservationExpiredError extends Error {
  constructor() {
    super("Reservation hold has expired");
    this.name = "ReservationExpiredError";
  }
}

export class UnauthorizedError extends Error {
  constructor() {
    super("You do not own this reservation");
    this.name = "UnauthorizedError";
  }
}

export interface CreateCheckoutInput {
  reservationId: string;
  userId: string;
  successUrl: string;
  cancelUrl: string;
}

export interface CreateCheckoutResult {
  checkoutUrl: string;
}

export async function createCheckout(
  reservationRepo: IReservationRepository,
  checkoutService: ICheckoutService,
  input: CreateCheckoutInput
): Promise<CreateCheckoutResult> {
  const reservation = await reservationRepo.findById(input.reservationId);
  if (!reservation) throw new ReservationNotFoundError();
  if (reservation.userId !== input.userId) throw new UnauthorizedError();

  if (reservation.status !== "PENDING" || reservation.expiresAt < new Date()) {
    throw new ReservationExpiredError();
  }

  const result = await checkoutService.createSession({
    reservationId: reservation.id,
    seatId: reservation.seatId,
    userId: reservation.userId,
    amount: 1000, // $10.00 in cents
    successUrl: input.successUrl,
    cancelUrl: input.cancelUrl,
  });

  return { checkoutUrl: result.checkoutUrl };
}
