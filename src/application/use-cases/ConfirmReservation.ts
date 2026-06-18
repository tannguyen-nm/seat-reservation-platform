import type { IReservationRepository } from "@/src/domain/ports/IReservationRepository";

export interface ConfirmReservationInput {
  reservationId: string;
  stripeSessionId: string;
  stripePaymentId: string;
}

export async function confirmReservation(
  reservationRepo: IReservationRepository,
  input: ConfirmReservationInput
): Promise<void> {
  // Idempotency check: if already confirmed with this Stripe session, no-op
  const bySession = await reservationRepo.findByStripeSessionId(input.stripeSessionId);
  if (bySession?.status === "CONFIRMED") return;

  const reservation = await reservationRepo.findById(input.reservationId);
  if (!reservation) return; // reservation missing — no-op (webhook for unknown reservation)
  if (reservation.status === "CONFIRMED") return; // already confirmed

  await reservationRepo.confirmWithEvent(
    input.reservationId,
    input.stripeSessionId,
    input.stripePaymentId,
    {
      type: "ReservationConfirmed",
      reservationId: input.reservationId,
      seatId: reservation.seatId,
      userId: reservation.userId,
      paymentId: input.stripePaymentId,
    }
  );
}
