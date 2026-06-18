import type { IReservationRepository } from "@/src/domain/ports/IReservationRepository";
import type { ISeatRepository } from "@/src/domain/ports/ISeatRepository";
import type { IOutboxRepository } from "@/src/domain/ports/IOutboxRepository";
import type { Reservation } from "@/src/domain/entities/Reservation";

export class SeatNotFoundError extends Error {
  constructor() {
    super("Seat not found");
    this.name = "SeatNotFoundError";
  }
}

export class SeatUnavailableError extends Error {
  constructor() {
    super("Seat is currently held or reserved");
    this.name = "SeatUnavailableError";
  }
}

export async function holdSeat(
  seatRepo: ISeatRepository,
  reservationRepo: IReservationRepository,
  outboxRepo: IOutboxRepository,
  seatId: string,
  userId: string
): Promise<Reservation> {
  const seat = await seatRepo.findById(seatId);
  if (!seat) throw new SeatNotFoundError();

  // Idempotency: same user already holds this seat → return existing reservation
  const existing = await reservationRepo.findActiveBySeatAndUser(seatId, userId);
  if (existing) return existing;

  // hold() internally runs the transaction + SELECT FOR UPDATE NOWAIT + TOCTOU check
  // throws SeatUnavailableError if already active
  const reservation = await reservationRepo.hold(seatId, userId);

  await outboxRepo.append({
    type: "SeatHeld",
    reservationId: reservation.id,
    seatId: reservation.seatId,
    userId: reservation.userId,
    expiresAt: reservation.expiresAt,
  });

  return reservation;
}
