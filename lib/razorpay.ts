import { createHmac, timingSafeEqual } from "crypto";
import { keyValue } from "@/lib/keys";

/**
 * Razorpay over plain HTTPS — no SDK needed.
 * Keys come from Admin → Settings, or RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET in the
 * hosting panel (test keys start with rzp_test_, live keys with rzp_live_).
 */
export const razorpayKeys = async () => {
  const id = ((await keyValue("RAZORPAY_KEY_ID")) ?? "").trim();
  const secret = ((await keyValue("RAZORPAY_KEY_SECRET")) ?? "").trim();
  return id && secret ? { id, secret, test: id.startsWith("rzp_test_") } : null;
};

export async function createRazorpayOrder(amountRupees: number, receipt: string, notes: Record<string, string>) {
  const keys = await razorpayKeys();
  if (!keys) throw new Error("Razorpay keys are not set");
  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Basic " + Buffer.from(`${keys.id}:${keys.secret}`).toString("base64"),
    },
    body: JSON.stringify({ amount: Math.round(amountRupees * 100), currency: "INR", receipt, notes }),
  });
  const data = (await res.json().catch(() => ({}))) as { id?: string; error?: { description?: string } };
  if (!res.ok || !data.id) throw new Error(data.error?.description || `Razorpay error ${res.status}`);
  return data.id;
}

const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** Checks the signature Razorpay returns to the browser after payment. */
export async function verifyPaymentSignature(orderId: string, paymentId: string, signature: string) {
  const keys = await razorpayKeys();
  if (!keys || !signature) return false;
  const expected = createHmac("sha256", keys.secret).update(`${orderId}|${paymentId}`).digest("hex");
  return safeEqual(expected, signature);
}

/** Checks the X-Razorpay-Signature header on webhooks (RAZORPAY_WEBHOOK_SECRET). */
export async function verifyWebhookSignature(body: string, signature: string) {
  const secret = ((await keyValue("RAZORPAY_WEBHOOK_SECRET")) ?? "").trim();
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(body).digest("hex");
  return safeEqual(expected, signature);
}
