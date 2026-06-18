export interface ChargeInput {
  reservationId: string;
  amount: number;
  cardNumber: string;
  cardExpiry: string;
  cardCvc: string;
}

export interface ChargeResult {
  success: boolean;
  paymentId?: string;
  error?: string;
}

export interface IPaymentService {
  charge(input: ChargeInput): Promise<ChargeResult>;
}
