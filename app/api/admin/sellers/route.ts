import { readContent, readListings, readOrders, readSellers } from "@/lib/content";
import { requireAdmin } from "@/lib/require-admin";
import { commissionOf, sellerEarnings, sellerSelf } from "@/data/sellers";

export const dynamic = "force-dynamic";

/** Every seller with their product counts and money */
export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  const [sellers, listings, orders, content] = await Promise.all([readSellers(), readListings(), readOrders(), readContent()]);
  return Response.json(
    sellers.map((s) => {
      const mine = listings.filter((l) => l.sellerId === s.id);
      const theirOrders = orders.filter((o) => o.items.some((it) => it.sellerId === s.id));
      return {
        ...sellerSelf(s),
        rate: commissionOf(s, content.settings.sellerCommission),
        products: { total: mine.length, live: mine.filter((l) => l.live && !l.paused).length, pending: mine.filter((l) => l.status === "pending").length },
        orders: theirOrders.length,
        earnings: sellerEarnings(theirOrders, s),
      };
    })
  );
}
