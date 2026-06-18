export interface CreateCheckoutInput {
  reservationId: string;
  seatId: string;
  userId: string;
  amount: number;
  successUrl: string;
  cancelUrl: string;
}

export interface CreateCheckoutResult {
  checkoutUrl: string;
  sessionId: string;
}

export interface ICheckoutService {
  createSession(input: CreateCheckoutInput): Promise<CreateCheckoutResult>;
}
