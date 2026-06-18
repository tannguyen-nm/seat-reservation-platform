import type { ReservationStatus } from "../value-objects/ReservationStatus";

export interface Reservation {
  id: string;
  seatId: string;
  userId: string;
  status: ReservationStatus;
  paymentId: string | null;
  stripeSessionId: string | null;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export function isExpired(r: Reservation): boolean {
  return r.status === "PENDING" && r.expiresAt < new Date();
}
