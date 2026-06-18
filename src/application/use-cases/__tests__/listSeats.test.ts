import { describe, it, expect, vi } from "vitest";
import { listSeats } from "../ListSeats";
import type { IReservationRepository } from "@/src/domain/ports/IReservationRepository";
import type { SeatWithStatus } from "@/src/domain/entities/Seat";

const makeReservationRepo = (seats: SeatWithStatus[]): IReservationRepository => ({
  findById: vi.fn(),
  findActiveForSeat: vi.fn(),
  findActiveBySeatAndUser: vi.fn(),
  findByStripeSessionId: vi.fn(),
  getSeatsWithStatus: vi.fn().mockResolvedValue(seats),
  hold: vi.fn(),
  confirm: vi.fn(),
  confirmWithEvent: vi.fn(),
  fail: vi.fn(),
});

describe("listSeats", () => {
  it("returns all seats with AVAILABLE status", async () => {
    const seats: SeatWithStatus[] = [
      { id: "s1", number: 1, status: "AVAILABLE" },
      { id: "s2", number: 2, status: "AVAILABLE" },
      { id: "s3", number: 3, status: "AVAILABLE" },
    ];
    const repo = makeReservationRepo(seats);

    const result = await listSeats(repo);

    expect(result).toHaveLength(3);
    expect(result.every((s) => s.status === "AVAILABLE")).toBe(true);
  });

  it("returns mixed statuses correctly", async () => {
    const seats: SeatWithStatus[] = [
      { id: "s1", number: 1, status: "AVAILABLE" },
      { id: "s2", number: 2, status: "HELD", reservationId: "res-1" },
      { id: "s3", number: 3, status: "RESERVED", reservationId: "res-2" },
    ];
    const repo = makeReservationRepo(seats);

    const result = await listSeats(repo);

    expect(result[0].status).toBe("AVAILABLE");
    expect(result[1].status).toBe("HELD");
    expect(result[2].status).toBe("RESERVED");
  });

  it("delegates to repository without transformation", async () => {
    const seats: SeatWithStatus[] = [{ id: "s1", number: 1, status: "AVAILABLE" }];
    const repo = makeReservationRepo(seats);

    await listSeats(repo);

    expect(repo.getSeatsWithStatus).toHaveBeenCalledOnce();
  });
});
