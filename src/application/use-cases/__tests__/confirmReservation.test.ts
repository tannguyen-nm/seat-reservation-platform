import { describe, it, expect, vi } from "vitest";
import { confirmReservation } from "../ConfirmReservation";
import type { IReservationRepository } from "@/src/domain/ports/IReservationRepository";
import type { Reservation } from "@/src/domain/entities/Reservation";

const makeReservation = (overrides: Partial<Reservation> = {}): Reservation => ({
  id: "res-1",
  seatId: "seat-1",
  userId: "user-1",
  status: "PENDING",
  paymentId: null,
  stripeSessionId: null,
  expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

const makeReservationRepo = (overrides: Partial<IReservationRepository> = {}): IReservationRepository => ({
  findById: vi.fn().mockResolvedValue(makeReservation()),
  findActiveForSeat: vi.fn(),
  findActiveBySeatAndUser: vi.fn(),
  findByStripeSessionId: vi.fn().mockResolvedValue(null),
  getSeatsWithStatus: vi.fn(),
  hold: vi.fn(),
  confirm: vi.fn(),
  confirmWithEvent: vi.fn().mockResolvedValue(makeReservation({ status: "CONFIRMED" })),
  fail: vi.fn(),
  ...overrides,
});

const input = {
  reservationId: "res-1",
  stripeSessionId: "cs_test_123",
  stripePaymentId: "pi_test_456",
};

describe("confirmReservation", () => {
  it("confirms reservation and writes outbox event atomically", async () => {
    const reservationRepo = makeReservationRepo();

    await confirmReservation(reservationRepo, input);

    expect(reservationRepo.confirmWithEvent).toHaveBeenCalledWith(
      "res-1",
      "cs_test_123",
      "pi_test_456",
      expect.objectContaining({ type: "ReservationConfirmed", seatId: "seat-1" })
    );
  });

  it("is a no-op if already confirmed with this Stripe session (idempotent webhook replay)", async () => {
    const alreadyConfirmed = makeReservation({ status: "CONFIRMED", stripeSessionId: "cs_test_123" });
    const reservationRepo = makeReservationRepo({
      findByStripeSessionId: vi.fn().mockResolvedValue(alreadyConfirmed),
    });

    await confirmReservation(reservationRepo, input);

    expect(reservationRepo.confirmWithEvent).not.toHaveBeenCalled();
  });

  it("is a no-op if reservation already CONFIRMED (different path)", async () => {
    const reservationRepo = makeReservationRepo({
      findByStripeSessionId: vi.fn().mockResolvedValue(null),
      findById: vi.fn().mockResolvedValue(makeReservation({ status: "CONFIRMED" })),
    });

    await confirmReservation(reservationRepo, input);

    expect(reservationRepo.confirmWithEvent).not.toHaveBeenCalled();
  });

  it("is a no-op if reservation is missing (unknown webhook)", async () => {
    const reservationRepo = makeReservationRepo({
      findByStripeSessionId: vi.fn().mockResolvedValue(null),
      findById: vi.fn().mockResolvedValue(null),
    });

    await expect(confirmReservation(reservationRepo, input)).resolves.toBeUndefined();
    expect(reservationRepo.confirmWithEvent).not.toHaveBeenCalled();
  });
});
