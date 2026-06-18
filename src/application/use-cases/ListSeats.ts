import type { IReservationRepository } from "@/src/domain/ports/IReservationRepository";
import type { SeatWithStatus } from "@/src/domain/entities/Seat";

export async function listSeats(
  repo: IReservationRepository
): Promise<SeatWithStatus[]> {
  return repo.getSeatsWithStatus();
}
