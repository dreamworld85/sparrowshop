/**
 * Cart, order and customer types plus the price calculation.
 * `computeQuote` is the single source of truth for totals: the server runs it
 * again when an order is placed, so prices sent from the browser are never trusted.
 */
import {
  deliveryCharge,
  hasVariants,
  regionForPincode,
  type ShipRegion,
  stockOf,
  variantLabel,
  type Coupon,
  type Settings,
  type ShopProduct,
} from "@/data/products";

import type { InvoiceInfo } from "@/data/gst";

export interface CartLine {
  productId: string;
  variantId?: string;
  qty: number;
}

export interface Address {
  name: string;
  phone: string;
  line1: string;
  line2: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
}

export type PaymentMethod = "cod" | "razorpay";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export type OrderStatus = "pending_payment" | "placed" | "confirmed" | "packed" | "shipped" | "delivered" | "cancelled" | "returned";

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: "Awaiting payment",
  placed: "Order placed",
  confirmed: "Confirmed",
  packed: "Packed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
};

/** The happy path, in order, for progress bars */
export const ORDER_STEPS: OrderStatus[] = ["placed", "confirmed", "packed", "shipped", "delivered"];

export interface OrderItem {
  productId: string;
  variantId?: string;
  title: string;
  variantLabel: string;
  image: string;
  category: string;
  price: number;
  mrp: number;
  qty: number;
  /** Frozen when the order is placed (or, for older orders, when the invoice is issued) */
  sku?: string;
  hsn?: string;
  /** GST % included in the price */
  gstRate?: number;
  /** The buyer's review, written after delivery */
  review?: ItemReview;
  /** Marketplace seller who sells and ships this item (not set = EVERSELL) */
  sellerId?: string;
  /** Commission % EVERSELL keeps on this item, fixed when the order is placed */
  commissionRate?: number;
  /** The seller's own price for one (before EVERSELL's commission was added); what the seller is paid */
  sellerPrice?: number;
  /** The seller's packing / shipping progress for this item */
  fulfil?: { status: "packed" | "shipped" | "delivered"; at: number; courier?: string; number?: string; url?: string };
}

/** A buyer's review of one item. Shown in the product's testimonials once the admin approves it. */
export interface ItemReview {
  /** 1–5 stars */
  rating: number;
  text: string;
  /** photos the buyer added (up to 4), /api/media/review-… */
  images: string[];
  /** name shown with the review, e.g. "Anjali P." */
  name: string;
  /** city from the delivery address */
  place: string;
  at: number;
  status: "pending" | "approved" | "hidden";
}

export const REVIEW_MAX_IMAGES = 4;
export const REVIEW_MAX_TEXT = 1000;

/** "Anjali Prakash" → "Anjali P." so a full name isn't shown publicly */
export function shortName(full: string) {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Customer";
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}

/** Parcel size for the courier: weight in kg, sizes in cm */
export interface PackageInfo {
  weight?: number;
  length?: number;
  width?: number;
  height?: number;
}

export interface Order {
  id: string;
  /** Secret part of the order link so only the buyer can open it */
  accessKey: string;
  createdAt: number;
  customerId?: string;
  customer: { name: string; phone: string; email: string };
  /** Delivery (shipping) address */
  address: Address;
  /** Billing address when different from the delivery address */
  billing?: Address;
  /** Buyer's GSTIN for a business purchase */
  buyerGstin?: string;
  items: OrderItem[];
  mrpTotal: number;
  subtotal: number;
  couponCode?: string;
  couponDiscount: number;
  shipping: number;
  codFee: number;
  total: number;
  payment: {
    method: PaymentMethod;
    status: PaymentStatus;
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
  };
  status: OrderStatus;
  history: { status: OrderStatus; at: number; note?: string }[];
  tracking?: { courier: string; number: string; url: string };
  /** Parcel weight and size, entered when packing */
  package?: PackageInfo;
  /** GST tax invoice, issued once the order is confirmed or paid */
  invoice?: InvoiceInfo;
  stockDeducted: boolean;
  /** Order emails sent to the customer */
  emails?: { status: OrderStatus; at: number; ok: boolean; via: "smtp" | "outbox"; error?: string }[];
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  addresses: Address[];
  createdAt: number;
  /** Profile photo, e.g. "/api/media/avatar-c_ab12-3f9e.webp" */
  avatar?: string;
  /** Google / Facebook account ids linked for one-tap sign-in */
  providers?: { google?: string; facebook?: string };
  /** true once the mobile number was confirmed with an SMS code */
  phoneVerified?: boolean;
}

export type PublicCustomer = Omit<Customer, "passwordHash" | "providers"> & { hasPassword: boolean; linked: ("google" | "facebook")[] };

/* ------------------------------------------------------------------ */
/* Quote                                                               */
/* ------------------------------------------------------------------ */

export interface QuoteLine extends OrderItem {
  key: string;
  available: number;
  problem?: string;
}

export interface Quote {
  lines: QuoteLine[];
  itemCount: number;
  mrpTotal: number;
  subtotal: number;
  productDiscount: number;
  coupon?: { code: string; discount: number; description: string };
  couponError?: string;
  shipping: number;
  /** Which delivery charge was used: Kerala, outside Kerala, or null when no pincode was given */
  shippingRegion: ShipRegion | null;
  codFee: number;
  codAvailable: boolean;
  /** Names of items in the bag that can't be paid by Cash on Delivery */
  codBlockedBy: string[];
  total: number;
  /** false when a line is out of stock / missing */
  ok: boolean;
}

export const lineKey = (l: { productId: string; variantId?: string }) => `${l.productId}::${l.variantId ?? ""}`;

export function couponDiscount(c: Coupon, subtotal: number) {
  const raw = c.type === "flat" ? c.value : (subtotal * c.value) / 100;
  const capped = c.type === "percent" && c.maxDiscount > 0 ? Math.min(raw, c.maxDiscount) : raw;
  return Math.max(0, Math.min(Math.round(capped), subtotal));
}

export function computeQuote(
  products: ShopProduct[],
  settings: Settings,
  lines: CartLine[],
  opts: { coupon?: Coupon | null; couponCode?: string; couponUses?: number; payment?: PaymentMethod; today?: string; pincode?: string } = {}
): Quote {
  const byId = new Map(products.map((p) => [p.id, p]));
  const merged = new Map<string, CartLine>();
  for (const l of lines) {
    if (!l || typeof l.productId !== "string") continue;
    const k = lineKey(l);
    const qty = Math.max(0, Math.floor(Number(l.qty) || 0));
    if (!qty) continue;
    const prev = merged.get(k);
    merged.set(k, { productId: l.productId, variantId: l.variantId || undefined, qty: (prev?.qty ?? 0) + qty });
  }

  const out: QuoteLine[] = [];
  for (const [key, l] of merged) {
    const p = byId.get(l.productId);
    if (!p) {
      out.push({ key, productId: l.productId, variantId: l.variantId, title: "Product no longer available", variantLabel: "", image: "", category: "", price: 0, mrp: 0, qty: l.qty, available: 0, problem: "No longer available" });
      continue;
    }
    const v = hasVariants(p) ? p.variants.find((x) => x.id === l.variantId) : undefined;
    if (hasVariants(p) && !v) {
      out.push({ key, productId: p.id, variantId: l.variantId, title: p.title, variantLabel: "", image: p.image, category: p.category, price: 0, mrp: 0, qty: l.qty, available: 0, problem: "This option is no longer available" });
      continue;
    }
    const available = Math.min(stockOf(p, v), settings.maxQtyPerItem);
    const qty = Math.min(l.qty, settings.maxQtyPerItem);
    const price = v ? v.price : p.price;
    const mrp = Math.max(v ? v.mrp : p.mrp, price);
    out.push({
      key,
      productId: p.id,
      variantId: v?.id,
      title: p.title,
      variantLabel: variantLabel(p, v),
      image: (v?.image || p.image) ?? "",
      category: p.category,
      price,
      mrp,
      qty,
      sku: (v?.sku || p.sku || "").trim() || undefined,
      hsn: p.hsn || undefined,
      gstRate: p.gstRate,
      ...(p.sellerId ? { sellerId: p.sellerId } : {}),
      available,
      problem: available <= 0 ? "Out of stock" : qty > available ? `Only ${available} left` : undefined,
    });
  }

  const valid = out.filter((l) => !l.problem);
  const subtotal = valid.reduce((s, l) => s + l.price * l.qty, 0);
  const mrpTotal = valid.reduce((s, l) => s + l.mrp * l.qty, 0);

  let coupon: Quote["coupon"];
  let couponError: string | undefined;
  const c = opts.coupon;
  if (opts.couponCode) {
    const today = opts.today ?? new Date().toISOString().slice(0, 10);
    if (!c || !c.active) couponError = "This coupon code isn't valid.";
    else if (c.expiresOn && c.expiresOn < today) couponError = "This coupon has expired.";
    else if (c.usageLimit > 0 && (opts.couponUses ?? 0) >= c.usageLimit) couponError = "This coupon has been fully used.";
    else if (subtotal < c.minOrder) couponError = `Add items worth ₹${Math.ceil(c.minOrder - subtotal)} more to use ${c.code}.`;
    else coupon = { code: c.code, discount: couponDiscount(c, subtotal), description: c.description };
  }

  const afterCoupon = subtotal - (coupon?.discount ?? 0);
  const shippingRegion = regionForPincode(opts.pincode);
  const shipping = subtotal === 0 ? 0 : deliveryCharge(settings, valid.map((l) => ({ product: byId.get(l.productId), qty: l.qty })), afterCoupon, shippingRegion);
  const preCod = afterCoupon + shipping;
  const codBlockedBy = [...new Set(valid.map((l) => byId.get(l.productId)).filter((p) => p && p.codAvailable === false).map((p) => p!.title))];
  const codAvailable = settings.codEnabled && !codBlockedBy.length && (settings.codMaxOrder <= 0 || preCod <= settings.codMaxOrder);
  const codFee = opts.payment === "cod" && codAvailable ? settings.codFee : 0;

  return {
    lines: out,
    itemCount: valid.reduce((s, l) => s + l.qty, 0),
    mrpTotal,
    subtotal,
    productDiscount: mrpTotal - subtotal,
    coupon,
    couponError,
    shipping,
    shippingRegion,
    codFee,
    codAvailable,
    codBlockedBy,
    total: preCod + codFee,
    ok: out.length > 0 && out.every((l) => !l.problem),
  };
}

/* ------------------------------------------------------------------ */
/* Address validation                                                  */
/* ------------------------------------------------------------------ */

export const PHONE_RE = /^[6-9]\d{9}$/;
export const PIN_RE = /^[1-9]\d{5}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const cleanPhone = (s: string) => s.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");

export function addressErrors(a: Partial<Address>): Partial<Record<keyof Address, string>> {
  const e: Partial<Record<keyof Address, string>> = {};
  if (!a.name?.trim()) e.name = "Enter the full name";
  if (!PHONE_RE.test(cleanPhone(a.phone ?? ""))) e.phone = "Enter a 10-digit mobile number";
  if (!a.line1?.trim()) e.line1 = "Enter house / flat and street";
  if (!a.city?.trim()) e.city = "Enter the city";
  if (!a.state?.trim()) e.state = "Choose the state";
  if (!PIN_RE.test((a.pincode ?? "").trim())) e.pincode = "Enter a 6-digit pincode";
  return e;
}

export function cleanAddress(a: Partial<Address>): Address {
  const s = (v: unknown, n = 120) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  return {
    name: s(a.name, 80),
    phone: cleanPhone(s(a.phone, 20)),
    line1: s(a.line1, 160),
    line2: s(a.line2, 160),
    landmark: s(a.landmark, 100),
    city: s(a.city, 60),
    state: s(a.state, 60),
    pincode: s(a.pincode, 6),
  };
}

export const formatAddress = (a: Address) =>
  [a.line1, a.line2, a.landmark, `${a.city}, ${a.state} ${a.pincode}`].filter((x) => x && x.trim()).join(", ");

/** Parcel weight/size: what was entered when packing, otherwise worked out from the products' packing details */
export function parcelOf(
  o: Pick<Order, "package" | "items">,
  packs: Map<string, { packWeight?: number; packLength?: number; packWidth?: number; packHeight?: number }>
): PackageInfo {
  if (o.package && (o.package.weight || o.package.length)) return o.package;
  let weight = 0;
  let length = 0, width = 0, height = 0;
  for (const it of o.items) {
    const p = packs.get(it.productId);
    if (!p) continue;
    weight += (p.packWeight ?? 0) * it.qty;
    length = Math.max(length, p.packLength ?? 0);
    width = Math.max(width, p.packWidth ?? 0);
    height += (p.packHeight ?? 0) * it.qty; // items stacked
  }
  const r = (n: number) => (n ? Math.round(n * 100) / 100 : undefined);
  return { weight: r(weight), length: r(length), width: r(width), height: r(height) };
}
