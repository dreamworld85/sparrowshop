import { readListings, readSellers } from "@/lib/content";
import { requireAdmin } from "@/lib/require-admin";

export const dynamic = "force-dynamic";

/** Counts for the admin menu badges */
export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  const [sellers, listings] = await Promise.all([readSellers(), readListings()]);
  return Response.json({ sellers: sellers.filter((s) => s.status === "pending").length, products: listings.filter((l) => l.status === "pending").length });
}
