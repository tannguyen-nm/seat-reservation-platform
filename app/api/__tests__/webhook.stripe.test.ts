import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/src/infrastructure/env", () => ({
  env: {
    DATABASE_URL: "postgresql://test",
    AUTH_SECRET: "test-secret-that-is-at-least-32-chars-long",
    STRIPE_SECRET_KEY: "sk_test_123",
    STRIPE_WEBHOOK_SECRET: "whsec_test123",
  },
}));

// vi.hoisted ensures this runs before module hoisting so the factory can reference it
const mockConstructEvent = vi.hoisted(() => vi.fn());

vi.mock("stripe", () => ({
  default: function MockStripe() {
    return { webhooks: { constructEvent: mockConstructEvent } };
  },
}));

vi.mock("@/src/infrastructure/db/prisma/PrismaReservationRepository", () => ({
  PrismaReservationRepository: vi.fn(),
}));

import { PrismaReservationRepository } from "@/src/infrastructure/db/prisma/PrismaReservationRepository";
import { POST } from "../webhook/stripe/route";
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

const makeRequest = (body = "{}") =>
  new NextRequest("http://localhost:3000/api/webhook/stripe", {
    method: "POST",
    headers: { "stripe-signature": "sig_test" },
    body,
  });

const makeRepo = (overrides = {}) => ({
  findById: vi.fn().mockResolvedValue(makeReservation()),
  findByStripeSessionId: vi.fn().mockResolvedValue(null),
  findActiveBySeatAndUser: vi.fn(),
  findActiveForSeat: vi.fn(),
  getSeatsWithStatus: vi.fn(),
  hold: vi.fn(),
  confirm: vi.fn(),
  confirmWithEvent: vi.fn().mockResolvedValue(makeReservation({ status: "CONFIRMED" })),
  fail: vi.fn(),
  ...overrides,
});

describe("POST /api/webhook/stripe", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 400 on invalid Stripe signature", async () => {
    mockConstructEvent.mockImplementation(() => {
      throw new Error("Invalid signature");
    });

    vi.mocked(PrismaReservationRepository).mockImplementation(function () {
      return makeRepo();
    } as never);

    const res = await POST(makeRequest());

    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toContain("Invalid");
  });

  it("confirms reservation on checkout.session.completed", async () => {
    const fakeEvent = {
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_test_123",
          payment_intent: "pi_test_456",
          metadata: { reservationId: "res-1", userId: "user-1" },
        },
      },
    };
    mockConstructEvent.mockReturnValue(fakeEvent);

    const repo = makeRepo();
    vi.mocked(PrismaReservationRepository).mockImplementation(function () {
      return repo;
    } as never);

    const res = await POST(makeRequest());

    expect(res.status).toBe(200);
    expect(repo.confirmWithEvent).toHaveBeenCalledWith(
      "res-1",
      "cs_test_123",
      "pi_test_456",
      expect.objectContaining({ type: "ReservationConfirmed" })
    );
  });

  it("is a no-op for duplicate webhook (idempotent replay)", async () => {
    const alreadyConfirmed = makeReservation({ status: "CONFIRMED", stripeSessionId: "cs_test_123" });
    const fakeEvent = {
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_test_123",
          payment_intent: "pi_test_456",
          metadata: { reservationId: "res-1", userId: "user-1" },
        },
      },
    };
    mockConstructEvent.mockReturnValue(fakeEvent);

    const repo = makeRepo({ findByStripeSessionId: vi.fn().mockResolvedValue(alreadyConfirmed) });
    vi.mocked(PrismaReservationRepository).mockImplementation(function () {
      return repo;
    } as never);

    const res = await POST(makeRequest());

    expect(res.status).toBe(200);
    expect(repo.confirmWithEvent).not.toHaveBeenCalled();
  });

  it("returns 200 for non-checkout events (ignored)", async () => {
    const fakeEvent = {
      type: "customer.created",
      data: { object: {} },
    };
    mockConstructEvent.mockReturnValue(fakeEvent);

    vi.mocked(PrismaReservationRepository).mockImplementation(function () {
      return makeRepo();
    } as never);

    const res = await POST(makeRequest());

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.received).toBe(true);
  });

  it("returns 400 if metadata is missing from event", async () => {
    const fakeEvent = {
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_test_123",
          payment_intent: "pi_test_456",
          metadata: {},
        },
      },
    };
    mockConstructEvent.mockReturnValue(fakeEvent);

    vi.mocked(PrismaReservationRepository).mockImplementation(function () {
      return makeRepo();
    } as never);

    const res = await POST(makeRequest());

    expect(res.status).toBe(400);
  });
});
