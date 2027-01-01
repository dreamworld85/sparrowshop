import { readContent, readInventory, readListings, readOrders } from "@/lib/content";
import { hasVariants, type Product } from "@/data/products";
import { commissionOf, sellerEarnings, sellerOrderView, sellerSelf, type Listing, type Seller } from "@/data/sellers";

/** Stock keys of one product: one per variant, or the product id */
export const stockKeys = (p: Product) => (hasVariants(p) ? p.variants.map((v) => v.id) : [p.id]);

/** Stock keys a seller may change: those of their own listings (draft and live versions) */
export function ownKeys(listings: Listing[], sellerId: string) {
  const keys = new Set<string>();
  for (const l of listings) {
    if (l.sellerId !== sellerId) continue;
    for (const k of stockKeys(l.draft)) keys.add(k);
    if (l.live) for (const k of stockKeys(l.live)) keys.add(k);
  }
  return keys;
}

/** Everything the seller dashboard shows */
export async function sellerDashboard(seller: Seller) {
  const [content, inventory, allListings, orders] = await Promise.all([readContent(), readInventory(), readListings(), readOrders()]);
  const listings = allListings.filter((l) => l.sellerId === seller.id).sort((a, b) => b.updatedAt - a.updatedAt);
  const keys = ownKeys(listings, seller.id);
  const mine = orders.filter((o) => o.items.some((it) => it.sellerId === seller.id));
  return {
    seller: sellerSelf(seller),
    commission: commissionOf(seller, content.settings.sellerCommission),
    listings,
    stock: Object.fromEntries([...keys].map((k) => [k, Math.max(0, inventory[k] ?? 0)])),
    orders: mine.map((o) => sellerOrderView(o, seller.id)),
    earnings: sellerEarnings(mine, seller),
    // sellers can list in any shown category (main or sub)
    categories: content.categories
      .filter((c) => !c.hidden && (!c.parent || content.categories.some((p) => p.id === c.parent && !p.hidden)))
      .map((c) => ({ id: c.id, label: c.label, parent: c.parent })),
    maxQty: content.settings.maxQtyPerItem,
    banner: content.sellerBanner,
    notice: content.sellerNotice,
  };
}
export type SellerDashboard = Awaited<ReturnType<typeof sellerDashboard>>;
