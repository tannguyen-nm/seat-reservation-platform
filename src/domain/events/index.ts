export interface SeatHeld {
  type: "SeatHeld";
  reservationId: string;
  seatId: string;
  userId: string;
  expiresAt: Date;
}

export interface ReservationConfirmed {
  type: "ReservationConfirmed";
  reservationId: string;
  seatId: string;
  userId: string;
  paymentId: string;
}

export interface ReservationFailed {
  type: "ReservationFailed";
  reservationId: string;
  seatId: string;
  userId: string;
  reason: string;
}

export type DomainEvent = SeatHeld | ReservationConfirmed | ReservationFailed;
