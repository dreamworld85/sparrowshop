import { randomBytes } from "crypto";
import { readContent, tx } from "@/lib/content";
import { requireSeller } from "@/lib/seller-auth";
import { editListing, listingKeys, setStock, stockFor } from "@/lib/seller-listings";
import { LISTING_PREFIX, MAX_LISTINGS_PER_SELLER, cleanSellerProduct, type Listing } from "@/data/sellers";

/** A seller adds a product (saved as a draft, or sent for review) */
export async function POST(req: Request) {
  const r = await requireSeller({ approved: true });
  if ("denied" in r) return r.denied;
  const b = (await req.json().catch(() => ({}))) as { product?: unknown; submit?: boolean; stock?: unknown };
  const { categories } = await readContent();
  const categoryIds = new Set(categories.map((c) => c.id));
  const now = Date.now();
  const res = await tx(
    (db) => {
      if (db.listings.filter((l) => l.sellerId === r.seller.id).length >= MAX_LISTINGS_PER_SELLER) return { error: "You've reached the product limit." };
      let id = "";
      do id = LISTING_PREFIX + randomBytes(4).toString("hex");
      while (db.listings.some((l) => l.id === id));
      const l: Listing = { id, sellerId: r.seller.id, draft: cleanSellerProduct({}, id, r.seller.id, now), status: "draft", createdAt: now, updatedAt: now };
      const err = editListing(l, b.product, b.submit === true, categoryIds, now);
      if (err) return { error: err };
      db.listings.push(l);
      setStock(db.inventory, stockFor(l.draft, b.stock), listingKeys(l));
      return { listing: l };
    },
    ["listings", "inventory"]
  );
  if ("error" in res) return Response.json({ error: res.error }, { status: 400 });
  return Response.json(res);
}
