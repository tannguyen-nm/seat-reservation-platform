import type { IPaymentService, ChargeInput, ChargeResult } from "@/src/domain/ports/IPaymentService";

const ALWAYS_SUCCESS = "4242424242424242";
const ALWAYS_DECLINE = "4000000000000002";

export class MockPaymentService implements IPaymentService {
  async charge(input: ChargeInput): Promise<ChargeResult> {
    const card = input.cardNumber.replace(/\s/g, "");

    if (card === ALWAYS_DECLINE) {
      return { success: false, error: "Your card was declined" };
    }

    const succeeds = card === ALWAYS_SUCCESS || Math.random() < 0.8;

    if (succeeds) {
      return {
        success: true,
        paymentId: `mock_pay_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      };
    }

    return { success: false, error: "Your card was declined" };
  }
}
