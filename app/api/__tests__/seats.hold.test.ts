import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/src/infrastructure/auth/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/src/infrastructure/db/prisma/PrismaSeatRepository", () => ({
  PrismaSeatRepository: vi.fn(),
}));

vi.mock("@/src/infrastructure/db/prisma/PrismaReservationRepository", () => ({
  PrismaReservationRepository: vi.fn(),
}));

vi.mock("@/src/infrastructure/db/prisma/PrismaOutboxRepository", () => ({
  PrismaOutboxRepository: vi.fn(),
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
import { PrismaSeatRepository } from "@/src/infrastructure/db/prisma/PrismaSeatRepository";
import { PrismaReservationRepository } from "@/src/infrastructure/db/prisma/PrismaReservationRepository";
import { PrismaOutboxRepository } from "@/src/infrastructure/db/prisma/PrismaOutboxRepository";
import { POST } from "../seats/[id]/hold/route";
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

const makeRequest = () =>
  new NextRequest("http://localhost:3000/api/seats/seat-1/hold", { method: "POST" });

const makeParams = (id = "seat-1") => ({ params: Promise.resolve({ id }) });

describe("POST /api/seats/[id]/hold", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 if not authenticated", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);

    const res = await POST(makeRequest(), makeParams());

    expect(res.status).toBe(401);
  });

  it("holds seat and returns 201", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "user-1" } } as never);

    vi.mocked(PrismaSeatRepository).mockImplementation(function () {
      return {
        findAll: vi.fn(),
        findById: vi.fn().mockResolvedValue({ id: "seat-1", number: 1 }),
      };
    } as never);

    vi.mocked(PrismaReservationRepository).mockImplementation(function () {
      return {
        findById: vi.fn(),
        findActiveForSeat: vi.fn(),
        findActiveBySeatAndUser: vi.fn().mockResolvedValue(null),
        findByStripeSessionId: vi.fn(),
        getSeatsWithStatus: vi.fn(),
        hold: vi.fn().mockResolvedValue(makeReservation()),
        confirm: vi.fn(),
        confirmWithEvent: vi.fn(),
        fail: vi.fn(),
      };
    } as never);

    vi.mocked(PrismaOutboxRepository).mockImplementation(function () {
      return {
        append: vi.fn().mockResolvedValue(undefined),
        fetchUnprocessed: vi.fn(),
        markProcessed: vi.fn(),
      };
    } as never);

    const res = await POST(makeRequest(), makeParams());
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.status).toBe("PENDING");
  });

  it("returns 404 if seat does not exist", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "user-1" } } as never);

    vi.mocked(PrismaSeatRepository).mockImplementation(function () {
      return {
        findAll: vi.fn(),
        findById: vi.fn().mockResolvedValue(null),
      };
    } as never);

    vi.mocked(PrismaReservationRepository).mockImplementation(function () {
      return {
        findById: vi.fn(),
        findActiveForSeat: vi.fn(),
        findActiveBySeatAndUser: vi.fn().mockResolvedValue(null),
        findByStripeSessionId: vi.fn(),
        getSeatsWithStatus: vi.fn(),
        hold: vi.fn(),
        confirm: vi.fn(),
        confirmWithEvent: vi.fn(),
        fail: vi.fn(),
      };
    } as never);

    vi.mocked(PrismaOutboxRepository).mockImplementation(function () {
      return {
        append: vi.fn(),
        fetchUnprocessed: vi.fn(),
        markProcessed: vi.fn(),
      };
    } as never);

    const res = await POST(makeRequest(), makeParams("nonexistent"));

    expect(res.status).toBe(404);
  });

  it("returns 409 if seat is unavailable", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "user-2" } } as never);

    vi.mocked(PrismaSeatRepository).mockImplementation(function () {
      return {
        findAll: vi.fn(),
        findById: vi.fn().mockResolvedValue({ id: "seat-1", number: 1 }),
      };
    } as never);

    const { SeatUnavailableError } = await import("@/src/application/use-cases/HoldSeat");

    vi.mocked(PrismaReservationRepository).mockImplementation(function () {
      return {
        findById: vi.fn(),
        findActiveForSeat: vi.fn(),
        findActiveBySeatAndUser: vi.fn().mockResolvedValue(null),
        findByStripeSessionId: vi.fn(),
        getSeatsWithStatus: vi.fn(),
        hold: vi.fn().mockRejectedValue(new SeatUnavailableError()),
        confirm: vi.fn(),
        confirmWithEvent: vi.fn(),
        fail: vi.fn(),
      };
    } as never);

    vi.mocked(PrismaOutboxRepository).mockImplementation(function () {
      return {
        append: vi.fn(),
        fetchUnprocessed: vi.fn(),
        markProcessed: vi.fn(),
      };
    } as never);

    const res = await POST(makeRequest(), makeParams());

    expect(res.status).toBe(409);
  });

  it("returns existing reservation if same user already holds seat (idempotent)", async () => {
    const existing = makeReservation();
    vi.mocked(auth).mockResolvedValue({ user: { id: "user-1" } } as never);

    vi.mocked(PrismaSeatRepository).mockImplementation(function () {
      return {
        findAll: vi.fn(),
        findById: vi.fn().mockResolvedValue({ id: "seat-1", number: 1 }),
      };
    } as never);

    vi.mocked(PrismaReservationRepository).mockImplementation(function () {
      return {
        findById: vi.fn(),
        findActiveForSeat: vi.fn(),
        findActiveBySeatAndUser: vi.fn().mockResolvedValue(existing),
        findByStripeSessionId: vi.fn(),
        getSeatsWithStatus: vi.fn(),
        hold: vi.fn(),
        confirm: vi.fn(),
        confirmWithEvent: vi.fn(),
        fail: vi.fn(),
      };
    } as never);

    vi.mocked(PrismaOutboxRepository).mockImplementation(function () {
      return {
        append: vi.fn(),
        fetchUnprocessed: vi.fn(),
        markProcessed: vi.fn(),
      };
    } as never);

    const res = await POST(makeRequest(), makeParams());
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.id).toBe("res-1");
  });
});
