/**
 * Marketplace sellers: other businesses selling on EVERSELL.
 *
 *   1. A business fills the form on /sell → a Seller with status "pending".
 *   2. Admin → Sellers approves (or rejects) them. Only approved sellers can list products.
 *   3. The seller adds products in /seller. Each one waits in Admin → Seller products
 *      until it is approved; only then is it on the shop.
 *   4. Price and stock changes go live at once. Title, photos, text, category and
 *      options go back to review, while the approved version stays on the shop.
 *   5. Customers buy as usual. The seller packs and ships their items and marks them
 *      Packed / Shipped / Delivered. EVERSELL keeps a commission and pays the rest out.
 */

import { normalizeProductInput, type Product } from "./products";
import type { Order, OrderItem } from "./orders";

export type SellerStatus = "pending" | "approved" | "rejected" | "suspended";

export const SELLER_STATUS_LABEL: Record<SellerStatus, string> = {
  pending: "Waiting for review",
  approved: "Approved",
  rejected: "Not approved",
  suspended: "Suspended",
};

export interface SellerAddress {
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
}

export interface SellerBank {
  holder: string;
  account: string;
  ifsc: string;
  /** optional UPI id for payouts */
  upi: string;
}

export interface Payout {
  id: string;
  amount: number;
  at: number;
  /** bank / UPI reference */
  reference: string;
  note?: string;
}

export interface Seller {
  id: string;
  email: string;
  passwordHash: string;
  /** contact person */
  name: string;
  phone: string;
  storeName: string;
  /** what they sell, in their words */
  about: string;
  gstin: string;
  pan: string;
  /** where the seller ships from */
  address: SellerAddress;
  bank: SellerBank;
  status: SellerStatus;
  /** shown to the seller when not approved or suspended */
  statusNote?: string;
  /** commission % for this seller; not set = the store's default */
  commission?: number;
  payouts: Payout[];
  createdAt: number;
  approvedAt?: number;
}

/** What the seller's own dashboard may see (no password hash) */
export type SellerSelf = Omit<Seller, "passwordHash">;
export const sellerSelf = (s: Seller): SellerSelf => {
  const { passwordHash: _p, ...rest } = s;
  return rest;
};

export type ListingStatus = "draft" | "pending" | "approved" | "rejected";

export const LISTING_STATUS_LABEL: Record<ListingStatus, string> = {
  draft: "Draft",
  pending: "Waiting for review",
  approved: "Live",
  rejected: "Changes needed",
};

/**
 * One seller product. `live` is what the shop shows (set when admin approves);
 * `draft` is the seller's working copy. While `status` is "pending" the draft waits for review.
 */
export interface Listing {
  /** also the product id on the shop, e.g. "sp-3f9a1c2b" */
  id: string;
  sellerId: string;
  draft: Product;
  live?: Product;
  status: ListingStatus;
  /** admin's note when changes are needed */
  reviewNote?: string;
  /** seller paused it: hidden from the shop, nothing deleted */
  paused?: boolean;
  createdAt: number;
  updatedAt: number;
  submittedAt?: number;
  approvedAt?: number;
}

export const LISTING_PREFIX = "sp-";
export const MAX_LISTINGS_PER_SELLER = 500;
export const DEFAULT_COMMISSION = 2;

/** Product fields whose change needs another review (everything else: price, MRP, stock) */
const REVIEWED: (keyof Product)[] = [
  "title",
  "category",
  "suggestedCategory",
  "image",
  "gallery",
  "description",
  "details",
  "highlights",
  "options",
  "hsn",
  "gstRate",
  "codAvailable",
  "returnsAvailable",
];

/** true when the draft differs from the live version in anything that needs review */
export function needsReview(draft: Product, live?: Product): boolean {
  if (!live) return true;
  const pick = (p: Product) => JSON.stringify(REVIEWED.map((k) => p[k] ?? null));
  if (pick(draft) !== pick(live)) return true;
  // a variant added or removed is a content change too; only their prices may differ freely
  const ids = (p: Product) => p.variants.map((v) => `${v.id}|${v.image ?? ""}`).join(",");
  return ids(draft) !== ids(live);
}

/** Copies the draft's prices onto the live version (they go live without review) */
export function applyPrices(live: Product, draft: Product): Product {
  const byId = new Map(draft.variants.map((v) => [v.id, v]));
  return {
    ...live,
    price: draft.price,
    mrp: draft.mrp,
    sku: draft.sku,
    variants: live.variants.map((v) => {
      const d = byId.get(v.id);
      return d ? { ...v, price: d.price, mrp: Math.max(d.mrp, d.price), sku: d.sku } : v;
    }),
  };
}

/** Seller photos must be ones they uploaded here */
const SAFE_MEDIA = /^\/api\/media\/[a-z0-9][a-z0-9-]{0,80}\.(jpg|jpeg|png|webp|gif|avif)$/;
const media = (u: unknown) => (typeof u === "string" && SAFE_MEDIA.test(u) ? u : "");

/**
 * Cleans a product sent by a seller: the normal product rules, then the things a
 * seller may not set (ratings, links to other marketplaces, custom HTML, delivery charges).
 */
export function cleanSellerProduct(raw: unknown, id: string, sellerId: string, createdAt: number): Product {
  const p = normalizeProductInput({ ...(raw as object), id });
  const sc = (raw as { suggestedCategory?: { main?: unknown; sub?: unknown } } | null)?.suggestedCategory;
  const clip = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, 60) : "");
  const suggestedCategory = sc && clip(sc.main) ? { main: clip(sc.main), sub: clip(sc.sub) } : undefined;
  return {
    ...p,
    id,
    status: "live",
    rating: 0,
    reviews: 0,
    image: media(p.image),
    gallery: p.gallery.map(media).filter(Boolean).slice(0, 7),
    variants: p.variants.map((v) => ({ ...v, image: media(v.image) || undefined })),
    links: {},
    customHtml: undefined,
    freeShipping: false,
    shippingKerala: undefined,
    shippingOutside: undefined,
    createdAt,
    sellerId,
    // "None of the above": no category yet, the seller's suggestion waits for the admin
    ...(suggestedCategory ? { category: "", suggestedCategory } : {}),
  };
}

/** What's missing before a product can be sent for review */
export function listingProblems(p: Product, categoryIds: Set<string>): string[] {
  const out: string[] = [];
  if (!p.title.trim() || p.title === "Untitled product") out.push("Add a product name");
  if (!categoryIds.has(p.category) && !p.suggestedCategory?.main) out.push("Choose a category, or suggest one");
  if (!p.image) out.push("Add a main photo");
  if (p.variants.length ? p.variants.some((v) => !(v.price > 0)) : !(p.price > 0)) out.push("Set a price above ₹0");
  if (!(p.details ?? "").trim() && !(p.description ?? "").trim() && !p.highlights.length) out.push("Describe the product");
  return out;
}

/* ------------------------------------------------------------------ */
/* Money                                                               */
/* ------------------------------------------------------------------ */

const round2 = (n: number) => Math.round(n * 100) / 100;

export const commissionOf = (s: Pick<Seller, "commission">, fallback: number) =>
  typeof s.commission === "number" ? s.commission : fallback;

/**
 * What shoppers pay for a seller's item: the seller's price plus EVERSELL's commission,
 * rounded to whole rupees. It never goes above the MRP (selling above MRP isn't allowed),
 * so when the seller's price is already close to the MRP the shop price stops at the MRP.
 */
export function shopPrice(sellerPrice: number, rate: number, mrp = 0) {
  if (!(sellerPrice > 0)) return sellerPrice;
  const up = Math.round(sellerPrice * (1 + Math.max(0, rate) / 100));
  return mrp >= sellerPrice && up > mrp ? mrp : up;
}

/** A seller's product as the shop shows it: every price with the commission added, MRP unchanged */
export function withCommission(p: Product, rate: number): Product {
  return {
    ...p,
    price: shopPrice(p.price, rate, p.mrp),
    variants: p.variants.map((v) => ({ ...v, price: shopPrice(v.price, rate, v.mrp) })),
  };
}

/** The seller's own price for one item of their product (a variant's price, or the product's) */
export function sellerUnitPrice(p: Product, variantId?: string) {
  const v = variantId ? p.variants.find((x) => x.id === variantId) : undefined;
  return v ? v.price : p.price;
}

export type FulfilStatus = "packed" | "shipped" | "delivered";
export const FULFIL_STEPS: FulfilStatus[] = ["packed", "shipped", "delivered"];

/** The seller's lines of one order, with what they earn on them */
export function sellerLines(o: Order, sellerId: string) {
  return o.items
    .map((it, index) => ({ it, index }))
    .filter((x) => x.it.sellerId === sellerId)
    .map(({ it, index }) => {
      const gross = round2(it.price * it.qty);
      const rate = it.commissionRate ?? DEFAULT_COMMISSION;
      // newer orders: commission was added on top of the seller's price, so the seller gets their own price
      // older orders: commission was taken out of the sale price
      const net = typeof it.sellerPrice === "number" ? Math.min(gross, round2(it.sellerPrice * it.qty)) : round2(gross - (gross * rate) / 100);
      return { item: it, index, gross, rate, commission: round2(gross - net), net };
    });
}

/** An order counts for the seller unless it never went through (unpaid / cancelled / returned) */
const counts = (o: Order) => o.status !== "pending_payment" && o.status !== "cancelled" && o.status !== "returned";

/** Sales, commission and what EVERSELL owes the seller (only delivered items are payable) */
export function sellerEarnings(orders: Order[], seller: Pick<Seller, "id" | "payouts">) {
  let sales = 0;
  let delivered = 0;
  let commission = 0;
  let earned = 0;
  let items = 0;
  for (const o of orders) {
    if (!counts(o)) continue;
    for (const l of sellerLines(o, seller.id)) {
      sales += l.gross;
      items += l.item.qty;
      const done = o.status === "delivered" || l.item.fulfil?.status === "delivered";
      if (done) {
        delivered += l.gross;
        commission += l.commission;
        earned += l.net;
      }
    }
  }
  const paid = seller.payouts.reduce((a, p) => a + p.amount, 0);
  return {
    sales: round2(sales),
    delivered: round2(delivered),
    commission: round2(commission),
    earned: round2(earned),
    paid: round2(paid),
    balance: round2(earned - paid),
    items,
  };
}

/** The seller's view of an order: their items only, the buyer's delivery details, nothing else */
export function sellerOrderView(o: Order, sellerId: string) {
  const lines = sellerLines(o, sellerId);
  return {
    id: o.id,
    createdAt: o.createdAt,
    status: o.status,
    payment: { method: o.payment.method, status: o.payment.status },
    customer: { name: o.customer.name, phone: o.customer.phone },
    address: o.address,
    lines: lines.map((l) => ({
      index: l.index,
      title: l.item.title,
      variantLabel: l.item.variantLabel,
      image: l.item.image,
      qty: l.item.qty,
      price: l.item.price,
      /** the seller's own price for one (what they get), when known */
      yourPrice: typeof l.item.sellerPrice === "number" ? l.item.sellerPrice : undefined,
      sku: l.item.sku,
      gross: l.gross,
      commission: l.commission,
      net: l.net,
      fulfil: l.item.fulfil,
    })),
    /** other sellers' / EVERSELL's items in the same order are not shown */
    total: round2(lines.reduce((a, l) => a + l.gross, 0)),
  };
}
export type SellerOrder = ReturnType<typeof sellerOrderView>;

/** Item-level shipping updates from a seller */
export function canFulfil(o: Order) {
  return o.status === "placed" || o.status === "confirmed" || o.status === "packed" || o.status === "shipped";
}

/**
 * After a seller updates their items: when every item of the order is at least at `step`,
 * the whole order moves to that step (so the customer gets the usual status email).
 */
export function orderStepFromItems(o: Order): FulfilStatus | null {
  const rank = (s?: FulfilStatus) => (s ? FULFIL_STEPS.indexOf(s) : -1);
  const min = Math.min(...o.items.map((it: OrderItem) => rank(it.fulfil?.status)));
  if (min < 0) return null;
  const step = FULFIL_STEPS[min];
  const current = ["placed", "confirmed", "packed", "shipped", "delivered"].indexOf(o.status);
  const target = ["placed", "confirmed", "packed", "shipped", "delivered"].indexOf(step);
  return target > current ? step : null;
}

/* ------------------------------------------------------------------ */
/* Cleaning stored records                                             */
/* ------------------------------------------------------------------ */

const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
export const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export function cleanSellerAddress(a: unknown): SellerAddress {
  const r = (a ?? {}) as Record<string, unknown>;
  return { line1: s(r.line1, 160), line2: s(r.line2, 160), city: s(r.city, 60), state: s(r.state, 60), pincode: s(r.pincode, 6).replace(/\D/g, "") };
}

export function cleanSellerBank(b: unknown): SellerBank {
  const r = (b ?? {}) as Record<string, unknown>;
  return {
    holder: s(r.holder, 100),
    account: s(r.account, 20).replace(/\s/g, ""),
    ifsc: s(r.ifsc, 11).toUpperCase(),
    upi: s(r.upi, 60).toLowerCase(),
  };
}
