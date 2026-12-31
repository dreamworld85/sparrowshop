import { readContent, readInventory, readListings, readSellers } from "@/lib/content";
import { requireAdmin } from "@/lib/require-admin";
import { stockKeys } from "@/lib/seller-data";

export const dynamic = "force-dynamic";

/** All seller products, newest change first, with the seller's name and stock */
export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  const [listings, sellers, inventory, content] = await Promise.all([readListings(), readSellers(), readInventory(), readContent()]);
  const byId = new Map(sellers.map((s) => [s.id, s]));
  const cat = new Map(content.categories.map((c) => [c.id, c.label]));
  return Response.json(
    listings
      .sort((a, b) => (b.submittedAt ?? b.updatedAt) - (a.submittedAt ?? a.updatedAt))
      .map((l) => ({
        ...l,
        seller: { id: l.sellerId, storeName: byId.get(l.sellerId)?.storeName ?? "Unknown seller", status: byId.get(l.sellerId)?.status ?? "rejected" },
        categoryLabel: l.draft.suggestedCategory
          ? `New category asked: ${[l.draft.suggestedCategory.main, l.draft.suggestedCategory.sub].filter(Boolean).join(" › ")}`
          : (cat.get(l.draft.category) ?? "No category"),
        stock: stockKeys(l.draft).reduce((a, k) => a + Math.max(0, inventory[k] ?? 0), 0),
      }))
  );
}
