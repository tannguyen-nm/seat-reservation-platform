import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/src/infrastructure/auth/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/src/infrastructure/db/prisma/PrismaReservationRepository", () => ({
  PrismaReservationRepository: vi.fn(),
}));

vi.mock("@/src/infrastructure/payment/StripeCheckoutService", () => ({
  StripeCheckoutService: vi.fn(),
}));

vi.mock("@/src/infrastructure/env", () => ({
  env: {
    DATABASE_URL: "postgresql://test",
    AUTH_SECRET: "test-secret-that-is-at-least-32-chars-long",
    STRIPE_SECRET_KEY: "sk_test_123",
    STRIPE_WEBHOOK_SECRET: "whsec_test123",
  },
}));

import { auth } from "@/src/infrastructure/auth/auth";
import { PrismaReservationRepository } from "@/src/infrastructure/db/prisma/PrismaReservationRepository";
import { StripeCheckoutService } from "@/src/infrastructure/payment/StripeCheckoutService";
import { POST } from "../checkout/route";
import { NextRequest } from "next/server";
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

const makeRequest = (body: object) =>
  new NextRequest("http://localhost:3000/api/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

describe("POST /api/checkout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 if not authenticated", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);

    const res = await POST(makeRequest({ reservationId: "res-1" }));

    expect(res.status).toBe(401);
  });

  it("returns checkout URL on success", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "user-1", email: "u@test.com" } } as never);

    const reservation = makeReservation();
    vi.mocked(PrismaReservationRepository).mockImplementation(function () {
      return {
        findById: vi.fn().mockResolvedValue(reservation),
        findActiveBySeatAndUser: vi.fn(),
        findByStripeSessionId: vi.fn(),
        findActiveForSeat: vi.fn(),
        getSeatsWithStatus: vi.fn(),
        hold: vi.fn(),
        confirm: vi.fn(),
        confirmWithEvent: vi.fn(),
        fail: vi.fn(),
      };
    } as never);

    vi.mocked(StripeCheckoutService).mockImplementation(function () {
      return {
        createSession: vi.fn().mockResolvedValue({
          checkoutUrl: "https://checkout.stripe.com/cs_test_1",
          sessionId: "cs_test_1",
        }),
      };
    } as never);

    const res = await POST(makeRequest({ reservationId: "res-1" }));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.checkoutUrl).toBe("https://checkout.stripe.com/cs_test_1");
  });

  it("returns 404 if reservation does not exist", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "user-1" } } as never);

    vi.mocked(PrismaReservationRepository).mockImplementation(function () {
      return {
        findById: vi.fn().mockResolvedValue(null),
        findActiveBySeatAndUser: vi.fn(),
        findByStripeSessionId: vi.fn(),
        findActiveForSeat: vi.fn(),
        getSeatsWithStatus: vi.fn(),
        hold: vi.fn(),
        confirm: vi.fn(),
        confirmWithEvent: vi.fn(),
        fail: vi.fn(),
      };
    } as never);

    vi.mocked(StripeCheckoutService).mockImplementation(function () {
      return { createSession: vi.fn() };
    } as never);

    const res = await POST(makeRequest({ reservationId: "nonexistent" }));

    expect(res.status).toBe(404);
  });

  it("returns 410 if reservation is expired", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "user-1" } } as never);

    const expired = makeReservation({ expiresAt: new Date(Date.now() - 1000) });
    vi.mocked(PrismaReservationRepository).mockImplementation(function () {
      return {
        findById: vi.fn().mockResolvedValue(expired),
        findActiveBySeatAndUser: vi.fn(),
        findByStripeSessionId: vi.fn(),
        findActiveForSeat: vi.fn(),
        getSeatsWithStatus: vi.fn(),
        hold: vi.fn(),
        confirm: vi.fn(),
        confirmWithEvent: vi.fn(),
        fail: vi.fn(),
      };
    } as never);

    vi.mocked(StripeCheckoutService).mockImplementation(function () {
      return { createSession: vi.fn() };
    } as never);

    const res = await POST(makeRequest({ reservationId: "res-1" }));

    expect(res.status).toBe(410);
  });

  it("returns 400 on invalid body", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "user-1" } } as never);

    const res = await POST(makeRequest({ reservationId: "" }));

    expect(res.status).toBe(400);
  });
});
