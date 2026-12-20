import { quoteFor } from "@/lib/shop";
import type { CartLine, PaymentMethod } from "@/data/orders";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { lines?: CartLine[]; coupon?: string; payment?: PaymentMethod; pincode?: string };
  const { quote } = await quoteFor(
    body.lines ?? [],
    body.coupon,
    body.payment === "cod" ? "cod" : body.payment === "razorpay" ? "razorpay" : undefined,
    typeof body.pincode === "string" ? body.pincode.slice(0, 6) : undefined
  );
  return Response.json(quote);
}
