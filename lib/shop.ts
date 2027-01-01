import { readContent, readInventory, readListings, readOrders, readSellers } from "@/lib/content";
import { toStorefront, type Product, type StoreContent } from "@/data/products";
import { reviewStats } from "@/lib/reviews";
import { commissionOf, withCommission } from "@/data/sellers";
import { computeQuote, type CartLine, type Order, type PaymentMethod } from "@/data/orders";

/**
 * Approved products of approved marketplace sellers, as shop products.
 * Shoppers see the seller's price plus EVERSELL's commission (see withCommission).
 */
export async function sellerProducts(defaultRate: number): Promise<Product[]> {
  const [sellers, listings] = await Promise.all([readSellers(), readListings()]);
  const ok = new Map(sellers.filter((s) => s.status === "approved").map((s) => [s.id, s]));
  return listings
    .filter((l) => l.live && !l.paused && ok.has(l.sellerId))
    .map((l) => {
      const seller = ok.get(l.sellerId)!;
      const live = withCommission(l.live!, commissionOf(seller, defaultRate));
      return { ...live, id: l.id, status: "live" as const, sellerId: l.sellerId, soldBy: seller.storeName };
    });
}

/** Everything the shop pages need, read fresh from disk. Seller products sit alongside EVERSELL's own. */
export async function loadShop() {
  const [own, inventory, orders] = await Promise.all([readContent(), readInventory(), readOrders().catch(() => [])]);
  const fromSellers = await sellerProducts(own.settings.sellerCommission);
  // products with published buyer reviews show their real stars and review count
  const stats = reviewStats(orders);
  const withStats = (p: Product): Product => {
    const s = stats.get(p.id);
    return s ? { ...p, rating: s.rating, reviews: s.count } : p;
  };
  const products = [...own.products, ...fromSellers].map(withStats);
  const content: StoreContent = { ...own, products };
  return { content, inventory, storefront: toStorefront(content, inventory) };
}

/** Orders that count towards a coupon's usage limit */
const countsAsUse = (o: Order) => o.status !== "cancelled" && o.status !== "pending_payment";

export async function quoteFor(lines: CartLine[], couponCode?: string, payment?: PaymentMethod, pincode?: string) {
  const { content, storefront } = await loadShop();
  const code = (couponCode ?? "").trim().toUpperCase();
  const coupon = code ? content.coupons.find((c) => c.code === code) ?? null : null;
  const couponUses = coupon?.usageLimit ? (await readOrders()).filter((o) => o.couponCode === code && countsAsUse(o)).length : 0;
  const quote = computeQuote(storefront.products, content.settings, Array.isArray(lines) ? lines.slice(0, 50) : [], {
    coupon,
    couponCode: code || undefined,
    couponUses,
    payment,
    pincode: typeof pincode === "string" ? pincode : undefined,
  });
  return { quote, content, storefront };
}

/** Releases stock held by online-payment orders that were never paid (after 30 minutes). */
export const PAYMENT_WINDOW_MS = 30 * 60 * 1000;

export function expireUnpaid(orders: Order[], inventory: Record<string, number>, now = Date.now()) {
  let changed = 0;
  for (const o of orders) {
    if (o.status === "pending_payment" && now - o.createdAt > PAYMENT_WINDOW_MS) {
      o.status = "cancelled";
      o.payment.status = "failed";
      o.history.push({ status: "cancelled", at: now, note: "Payment not completed in 30 minutes" });
      if (o.stockDeducted) {
        for (const it of o.items) {
          const k = it.variantId || it.productId;
          inventory[k] = (inventory[k] ?? 0) + it.qty;
        }
        o.stockDeducted = false;
      }
      changed++;
    }
  }
  return changed;
}

export function restock(o: Order, inventory: Record<string, number>) {
  if (!o.stockDeducted) return;
  for (const it of o.items) {
    const k = it.variantId || it.productId;
    inventory[k] = (inventory[k] ?? 0) + it.qty;
  }
  o.stockDeducted = false;
}

/** Returns the first line that can't be covered, or null after deducting everything. */
export function deductStock(o: Order, inventory: Record<string, number>): string | null {
  for (const it of o.items) {
    const k = it.variantId || it.productId;
    if ((inventory[k] ?? 0) < it.qty) return it.title;
  }
  for (const it of o.items) {
    const k = it.variantId || it.productId;
    inventory[k] = (inventory[k] ?? 0) - it.qty;
  }
  o.stockDeducted = true;
  return null;
}

export function newOrderId(existing: Set<string>) {
  const d = new Date();
  const stamp = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let id = "";
  do {
    id = `AU${stamp}-` + Array.from({ length: 5 }, () => abc[Math.floor(Math.random() * abc.length)]).join("");
  } while (existing.has(id));
  return id;
}

/** What a shopper may see about their order (everything except internal fields). */
export const publicOrder = (o: Order) => {
  // the invoice's seller copy and the parcel details stay on the server; the customer only needs the invoice number
  const { accessKey: _k, customerId: _c, stockDeducted: _s, invoice, package: _p, ...rest } = o;
  return { ...rest, invoiceNo: invoice?.number };
};
