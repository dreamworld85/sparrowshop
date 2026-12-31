import { endSellerSession } from "@/lib/seller-auth";

export async function POST() {
  await endSellerSession();
  return Response.json({ ok: true });
}
