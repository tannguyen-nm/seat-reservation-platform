import type { Reservation } from "../entities/Reservation";
import type { SeatWithStatus } from "../entities/Seat";
import type { DomainEvent } from "../events";

export interface IReservationRepository {
  findById(id: string): Promise<Reservation | null>;
  findActiveForSeat(seatId: string): Promise<Reservation | null>;
  findActiveBySeatAndUser(seatId: string, userId: string): Promise<Reservation | null>;
  findByStripeSessionId(stripeSessionId: string): Promise<Reservation | null>;
  getSeatsWithStatus(): Promise<SeatWithStatus[]>;
  hold(seatId: string, userId: string): Promise<Reservation>;
  confirm(reservationId: string, paymentId: string): Promise<Reservation>;
  confirmWithEvent(reservationId: string, stripeSessionId: string, paymentId: string, event: DomainEvent): Promise<Reservation>;
  fail(reservationId: string, reason: string): Promise<Reservation>;
}
