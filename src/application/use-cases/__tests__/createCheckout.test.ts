import { describe, it, expect, vi } from "vitest";
import {
  createCheckout,
  ReservationNotFoundError,
  ReservationExpiredError,
  UnauthorizedError,
} from "../CreateCheckout";
import type { IReservationRepository } from "@/src/domain/ports/IReservationRepository";
import type { ICheckoutService } from "@/src/domain/ports/ICheckoutService";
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

const makeReservationRepo = (reservation: Reservation | null): IReservationRepository => ({
  findById: vi.fn().mockResolvedValue(reservation),
  findActiveForSeat: vi.fn(),
  findActiveBySeatAndUser: vi.fn(),
  findByStripeSessionId: vi.fn(),
  getSeatsWithStatus: vi.fn(),
  hold: vi.fn(),
  confirm: vi.fn(),
  confirmWithEvent: vi.fn(),
  fail: vi.fn(),
});

const makeCheckoutService = (): ICheckoutService => ({
  createSession: vi.fn().mockResolvedValue({ checkoutUrl: "https://checkout.stripe.com/test", sessionId: "cs_test_123" }),
});

describe("createCheckout", () => {
  const input = {
    reservationId: "res-1",
    userId: "user-1",
    successUrl: "http://localhost:3000/checkout/success",
    cancelUrl: "http://localhost:3000/checkout/cancel",
  };

  it("creates Stripe checkout session and returns URL", async () => {
    const reservationRepo = makeReservationRepo(makeReservation());
    const checkoutService = makeCheckoutService();

    const result = await createCheckout(reservationRepo, checkoutService, input);

    expect(result.checkoutUrl).toBe("https://checkout.stripe.com/test");
    expect(checkoutService.createSession).toHaveBeenCalledWith(
      expect.objectContaining({ reservationId: "res-1", amount: 1000 })
    );
  });

  it("throws ReservationNotFoundError if reservation does not exist", async () => {
    const reservationRepo = makeReservationRepo(null);
    const checkoutService = makeCheckoutService();

    await expect(createCheckout(reservationRepo, checkoutService, input)).rejects.toThrow(
      ReservationNotFoundError
    );
    expect(checkoutService.createSession).not.toHaveBeenCalled();
  });

  it("throws UnauthorizedError if userId does not match reservation", async () => {
    const reservation = makeReservation({ userId: "other-user" });
    const reservationRepo = makeReservationRepo(reservation);
    const checkoutService = makeCheckoutService();

    await expect(
      createCheckout(reservationRepo, checkoutService, { ...input, userId: "user-1" })
    ).rejects.toThrow(UnauthorizedError);
  });

  it("throws ReservationExpiredError if reservation is expired", async () => {
    const expired = makeReservation({ expiresAt: new Date(Date.now() - 1000) });
    const reservationRepo = makeReservationRepo(expired);
    const checkoutService = makeCheckoutService();

    await expect(createCheckout(reservationRepo, checkoutService, input)).rejects.toThrow(
      ReservationExpiredError
    );
  });

  it("throws ReservationExpiredError if reservation is not PENDING", async () => {
    const confirmed = makeReservation({ status: "CONFIRMED" });
    const reservationRepo = makeReservationRepo(confirmed);
    const checkoutService = makeCheckoutService();

    await expect(createCheckout(reservationRepo, checkoutService, input)).rejects.toThrow(
      ReservationExpiredError
    );
  });
});
