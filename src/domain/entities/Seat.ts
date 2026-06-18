import type { SeatStatus } from "../value-objects/SeatStatus";

export interface Seat {
  id: string;
  number: number;
}

export interface SeatWithStatus extends Seat {
  status: SeatStatus;
  reservationId?: string;
}
