import { describe, it, expect, vi } from "vitest";
import { holdSeat, SeatNotFoundError, SeatUnavailableError } from "../HoldSeat";
import type { ISeatRepository } from "@/src/domain/ports/ISeatRepository";
import type { IReservationRepository } from "@/src/domain/ports/IReservationRepository";
import type { IOutboxRepository } from "@/src/domain/ports/IOutboxRepository";
import type { Reservation } from "@/src/domain/entities/Reservation";
import type { Seat } from "@/src/domain/entities/Seat";

const makeSeat = (id = "seat-1"): Seat => ({ id, number: 1 });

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

const makeSeatRepo = (seat: Seat | null = makeSeat()): ISeatRepository => ({
  findAll: vi.fn(),
  findById: vi.fn().mockResolvedValue(seat),
});

const makeReservationRepo = (overrides: Partial<IReservationRepository> = {}): IReservationRepository => ({
  findById: vi.fn().mockResolvedValue(null),
  findActiveForSeat: vi.fn().mockResolvedValue(null),
  findActiveBySeatAndUser: vi.fn().mockResolvedValue(null),
  findByStripeSessionId: vi.fn().mockResolvedValue(null),
  getSeatsWithStatus: vi.fn().mockResolvedValue([]),
  hold: vi.fn().mockResolvedValue(makeReservation()),
  confirm: vi.fn(),
  confirmWithEvent: vi.fn(),
  fail: vi.fn(),
  ...overrides,
});

const makeOutboxRepo = (): IOutboxRepository => ({
  append: vi.fn().mockResolvedValue(undefined),
  fetchUnprocessed: vi.fn(),
  markProcessed: vi.fn(),
});

describe("holdSeat", () => {
  it("holds seat and emits SeatHeld event", async () => {
    const seatRepo = makeSeatRepo();
    const reservationRepo = makeReservationRepo();
    const outboxRepo = makeOutboxRepo();

    const result = await holdSeat(seatRepo, reservationRepo, outboxRepo, "seat-1", "user-1");

    expect(reservationRepo.hold).toHaveBeenCalledWith("seat-1", "user-1");
    expect(outboxRepo.append).toHaveBeenCalledWith(
      expect.objectContaining({ type: "SeatHeld", seatId: "seat-1", userId: "user-1" })
    );
    expect(result.status).toBe("PENDING");
  });

  it("throws SeatNotFoundError if seat does not exist", async () => {
    const seatRepo = makeSeatRepo(null);
    const reservationRepo = makeReservationRepo();
    const outboxRepo = makeOutboxRepo();

    await expect(holdSeat(seatRepo, reservationRepo, outboxRepo, "seat-x", "user-1")).rejects.toThrow(
      SeatNotFoundError
    );
    expect(reservationRepo.hold).not.toHaveBeenCalled();
  });

  it("throws SeatUnavailableError if seat already held by another user", async () => {
    const seatRepo = makeSeatRepo();
    const holdFn = vi.fn().mockRejectedValue(new SeatUnavailableError());
    const reservationRepo = makeReservationRepo({ hold: holdFn });
    const outboxRepo = makeOutboxRepo();

    await expect(holdSeat(seatRepo, reservationRepo, outboxRepo, "seat-1", "user-2")).rejects.toThrow(
      SeatUnavailableError
    );
    expect(outboxRepo.append).not.toHaveBeenCalled();
  });

  it("returns existing reservation if same user already holds the seat (idempotent)", async () => {
    const existing = makeReservation();
    const seatRepo = makeSeatRepo();
    const reservationRepo = makeReservationRepo({
      findActiveBySeatAndUser: vi.fn().mockResolvedValue(existing),
    });
    const outboxRepo = makeOutboxRepo();

    const result = await holdSeat(seatRepo, reservationRepo, outboxRepo, "seat-1", "user-1");

    expect(result).toBe(existing);
    expect(reservationRepo.hold).not.toHaveBeenCalled();
    expect(outboxRepo.append).not.toHaveBeenCalled();
  });

  it("does not emit event if returning idempotent existing hold", async () => {
    const existing = makeReservation();
    const seatRepo = makeSeatRepo();
    const reservationRepo = makeReservationRepo({
      findActiveBySeatAndUser: vi.fn().mockResolvedValue(existing),
    });
    const outboxRepo = makeOutboxRepo();

    await holdSeat(seatRepo, reservationRepo, outboxRepo, "seat-1", "user-1");

    expect(outboxRepo.append).not.toHaveBeenCalled();
  });

  it("only one of two concurrent holds for the same seat succeeds", async () => {
    // Simulates the DB-level "SELECT FOR UPDATE NOWAIT" race: the first caller
    // to reach the repository wins the lock, every other concurrent caller
    // for the same seat is rejected with SeatUnavailableError.
    let locked = false;
    const holdFn = vi.fn().mockImplementation(async () => {
      if (locked) throw new SeatUnavailableError();
      locked = true;
      return makeReservation();
    });

    const seatRepo = makeSeatRepo();
    const reservationRepo = makeReservationRepo({ hold: holdFn });
    const outboxRepo = makeOutboxRepo();

    const results = await Promise.allSettled([
      holdSeat(seatRepo, reservationRepo, outboxRepo, "seat-1", "user-1"),
      holdSeat(seatRepo, reservationRepo, outboxRepo, "seat-1", "user-2"),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(SeatUnavailableError);
  });
});
