import { requireSeller } from "@/lib/seller-auth";
import { sellerDashboard } from "@/lib/seller-data";

export const dynamic = "force-dynamic";

export async function GET() {
  const r = await requireSeller();
  if ("denied" in r) return r.denied;
  return Response.json(await sellerDashboard(r.seller));
}
