import { describe, it, expect, vi } from "vitest";
import { processPayment, ReservationNotFoundError, ReservationExpiredError } from "../ProcessPayment";
import type { IReservationRepository } from "@/src/domain/ports/IReservationRepository";
import type { IOutboxRepository } from "@/src/domain/ports/IOutboxRepository";
import type { IPaymentService } from "@/src/domain/ports/IPaymentService";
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
  findByStripeSessionId: vi.fn(),
  getSeatsWithStatus: vi.fn(),
  hold: vi.fn(),
  confirm: vi.fn().mockResolvedValue(makeReservation({ status: "CONFIRMED", paymentId: "pay-1" })),
  confirmWithEvent: vi.fn(),
  fail: vi.fn().mockResolvedValue(makeReservation({ status: "FAILED" })),
  ...overrides,
});

const makeOutboxRepo = (): IOutboxRepository => ({
  append: vi.fn().mockResolvedValue(undefined),
  fetchUnprocessed: vi.fn(),
  markProcessed: vi.fn(),
});

const validInput = {
  reservationId: "res-1",
  cardNumber: "4242424242424242",
  cardExpiry: "12/30",
  cardCvc: "123",
};

describe("processPayment", () => {
  it("confirms reservation and emits ReservationConfirmed on successful charge", async () => {
    const reservationRepo = makeReservationRepo();
    const outboxRepo = makeOutboxRepo();
    const paymentService: IPaymentService = {
      charge: vi.fn().mockResolvedValue({ success: true, paymentId: "pay-1" }),
    };

    const result = await processPayment(reservationRepo, outboxRepo, paymentService, validInput);

    expect(result.success).toBe(true);
    expect(reservationRepo.confirm).toHaveBeenCalledWith("res-1", "pay-1");
    expect(outboxRepo.append).toHaveBeenCalledWith(
      expect.objectContaining({ type: "ReservationConfirmed", reservationId: "res-1" })
    );
  });

  it("marks reservation failed and emits ReservationFailed on card decline", async () => {
    const reservationRepo = makeReservationRepo();
    const outboxRepo = makeOutboxRepo();
    const paymentService: IPaymentService = {
      charge: vi.fn().mockResolvedValue({ success: false, error: "Card declined" }),
    };

    const result = await processPayment(reservationRepo, outboxRepo, paymentService, validInput);

    expect(result.success).toBe(false);
    expect(result.error).toBe("Card declined");
    expect(reservationRepo.confirm).not.toHaveBeenCalled();
    expect(reservationRepo.fail).toHaveBeenCalledWith("res-1", "Card declined");
    expect(outboxRepo.append).toHaveBeenCalledWith(
      expect.objectContaining({ type: "ReservationFailed", reservationId: "res-1", reason: "Card declined" })
    );
  });

  it("throws ReservationNotFoundError if reservation does not exist", async () => {
    const reservationRepo = makeReservationRepo({ findById: vi.fn().mockResolvedValue(null) });
    const outboxRepo = makeOutboxRepo();
    const paymentService: IPaymentService = { charge: vi.fn() };

    await expect(
      processPayment(reservationRepo, outboxRepo, paymentService, validInput)
    ).rejects.toThrow(ReservationNotFoundError);
    expect(paymentService.charge).not.toHaveBeenCalled();
  });

  it("throws ReservationExpiredError if hold has expired", async () => {
    const reservationRepo = makeReservationRepo({
      findById: vi.fn().mockResolvedValue(makeReservation({ expiresAt: new Date(Date.now() - 1000) })),
    });
    const outboxRepo = makeOutboxRepo();
    const paymentService: IPaymentService = { charge: vi.fn() };

    await expect(
      processPayment(reservationRepo, outboxRepo, paymentService, validInput)
    ).rejects.toThrow(ReservationExpiredError);
    expect(paymentService.charge).not.toHaveBeenCalled();
  });

  it("throws ReservationExpiredError if reservation is not PENDING", async () => {
    const reservationRepo = makeReservationRepo({
      findById: vi.fn().mockResolvedValue(makeReservation({ status: "CONFIRMED" })),
    });
    const outboxRepo = makeOutboxRepo();
    const paymentService: IPaymentService = { charge: vi.fn() };

    await expect(
      processPayment(reservationRepo, outboxRepo, paymentService, validInput)
    ).rejects.toThrow(ReservationExpiredError);
  });
});
