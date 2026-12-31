import { readListings, tx } from "@/lib/content";
import { requireSeller } from "@/lib/seller-auth";
import { ownKeys } from "@/lib/seller-data";
import { setStock } from "@/lib/seller-listings";

/** Quick stock changes from the seller's Inventory tab: { stock: { key: qty } } */
export async function PUT(req: Request) {
  const r = await requireSeller({ approved: true });
  if ("denied" in r) return r.denied;
  const b = (await req.json().catch(() => ({}))) as { stock?: unknown };
  const allowed = ownKeys(await readListings(), r.seller.id);
  const n = await tx((db) => setStock(db.inventory, b.stock, allowed), ["inventory"]);
  return Response.json({ ok: true, changed: n });
}
