import type { IReservationRepository } from "@/src/domain/ports/IReservationRepository";
import type { IOutboxRepository } from "@/src/domain/ports/IOutboxRepository";
import type { IPaymentService } from "@/src/domain/ports/IPaymentService";
import type { Reservation } from "@/src/domain/entities/Reservation";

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

export interface ProcessPaymentInput {
  reservationId: string;
  cardNumber: string;
  cardExpiry: string;
  cardCvc: string;
}

export interface ProcessPaymentResult {
  success: boolean;
  reservation: Reservation;
  error?: string;
}

export async function processPayment(
  reservationRepo: IReservationRepository,
  outboxRepo: IOutboxRepository,
  paymentService: IPaymentService,
  input: ProcessPaymentInput
): Promise<ProcessPaymentResult> {
  const reservation = await reservationRepo.findById(input.reservationId);
  if (!reservation) throw new ReservationNotFoundError();

  if (reservation.status !== "PENDING" || reservation.expiresAt < new Date()) {
    throw new ReservationExpiredError();
  }

  const result = await paymentService.charge({
    reservationId: input.reservationId,
    amount: 1000,
    cardNumber: input.cardNumber,
    cardExpiry: input.cardExpiry,
    cardCvc: input.cardCvc,
  });

  if (result.success && result.paymentId) {
    const confirmed = await reservationRepo.confirm(
      input.reservationId,
      result.paymentId
    );
    await outboxRepo.append({
      type: "ReservationConfirmed",
      reservationId: confirmed.id,
      seatId: confirmed.seatId,
      userId: confirmed.userId,
      paymentId: result.paymentId,
    });
    return { success: true, reservation: confirmed };
  } else {
    const failed = await reservationRepo.fail(
      input.reservationId,
      result.error ?? "Payment declined"
    );
    await outboxRepo.append({
      type: "ReservationFailed",
      reservationId: failed.id,
      seatId: failed.seatId,
      userId: failed.userId,
      reason: result.error ?? "Payment declined",
    });
    return { success: false, reservation: failed, error: result.error };
  }
}
