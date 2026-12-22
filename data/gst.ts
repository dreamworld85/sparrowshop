/**
 * Indian GST invoicing: seller details, GST rates, invoice numbers, and the tax
 * breakdown of an order. Prices in the store include GST, so tax is worked out
 * backwards from what the customer paid (₹1,180 at 18% = ₹1,000 + ₹180 GST).
 * Pure functions only, safe to use in the browser and on the server.
 */
import type { Address, Order, OrderItem } from "@/data/orders";

/* ------------------------------------------------------------------ */
/* Seller details (Admin → Settings → Seller & GST)                   */
/* ------------------------------------------------------------------ */

export type ShippingTaxMode = "highest" | "fixed" | "none";

export interface SellerInfo {
  /** Legal business name as on the GST certificate */
  legalName: string;
  /** Street address, one line per row */
  address: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  email: string;
  /** 15-character GSTIN, "" when not registered */
  gstin: string;
  /** Signature image for "Authorised signatory" */
  signature: string;
  /** Invoice numbers look like GS/2026-27/0001 */
  invoicePrefix: string;
  /** GST % used when a product has no rate of its own */
  defaultGstRate: number;
  /** HSN code used when a product has none */
  defaultHsn: string;
  /**
   * Tax on delivery and COD charges:
   * highest = same rate as the highest-rated item (composite supply, the usual rule),
   * fixed = always shippingGstRate, none = not taxed
   */
  shippingTax: ShippingTaxMode;
  shippingGstRate: number;
}

/** GST rates to choose from (GST 2.0, from 22 Sep 2025: 5%, 18%, 40%, plus 0% and 3% for gold/silver) */
export const GST_RATES = [0, 3, 5, 18, 40] as const;
/** Older rates still accepted on saved products and orders (12% and 28% before 22 Sep 2025) */
const VALID_RATES: readonly number[] = [0, 0.25, 3, 5, 12, 18, 28, 40];

export const DEFAULT_SELLER: SellerInfo = {
  legalName: "",
  address: "",
  city: "",
  state: "Kerala",
  pincode: "",
  phone: "",
  email: "",
  gstin: "",
  signature: "",
  invoicePrefix: "GS",
  defaultGstRate: 18,
  defaultHsn: "",
  shippingTax: "highest",
  shippingGstRate: 18,
};

/** GST state codes (the first two digits of a GSTIN) */
export const GST_STATE_CODES: Record<string, string> = {
  "Jammu and Kashmir": "01", "Himachal Pradesh": "02", Punjab: "03", Chandigarh: "04", Uttarakhand: "05", Haryana: "06",
  Delhi: "07", Rajasthan: "08", "Uttar Pradesh": "09", Bihar: "10", Sikkim: "11", "Arunachal Pradesh": "12", Nagaland: "13",
  Manipur: "14", Mizoram: "15", Tripura: "16", Meghalaya: "17", Assam: "18", "West Bengal": "19", Jharkhand: "20", Odisha: "21",
  Chhattisgarh: "22", "Madhya Pradesh": "23", Gujarat: "24", "Dadra and Nagar Haveli and Daman and Diu": "26", Maharashtra: "27",
  Karnataka: "29", Goa: "30", Lakshadweep: "31", Kerala: "32", "Tamil Nadu": "33", Puducherry: "34",
  "Andaman and Nicobar Islands": "35", Telangana: "36", "Andhra Pradesh": "37", Ladakh: "38",
};

export const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const HSN_RE = /^[0-9]{4,8}$/;

/** "" when fine, otherwise what is wrong with the GSTIN (for the given state, if any) */
export function gstinProblem(gstin: string, state?: string) {
  const g = gstin.trim().toUpperCase();
  if (!g) return "";
  if (!GSTIN_RE.test(g)) return "A GSTIN has 15 characters, like 32ABCDE1234F1Z5.";
  const code = state ? GST_STATE_CODES[state] : undefined;
  if (code && g.slice(0, 2) !== code) return `A ${state} GSTIN starts with ${code}.`;
  return "";
}

const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const rate = (v: unknown, fallback: number) => {
  const n = Number(v);
  return VALID_RATES.includes(n) ? n : fallback;
};
/** A product's own GST %, or undefined to use the store default */
export const optRate = (v: unknown) => (v === "" || v === undefined || v === null ? undefined : VALID_RATES.includes(Number(v)) ? Number(v) : undefined);
export const cleanHsn = (v: unknown) => str(v, 8).replace(/\D/g, "").slice(0, 8);

export function normalizeSeller(raw: unknown): SellerInfo {
  const r = (raw ?? {}) as Record<string, unknown>;
  const state = str(r.state, 60);
  return {
    legalName: str(r.legalName, 120),
    address: str(r.address, 300),
    city: str(r.city, 60),
    state: state in GST_STATE_CODES ? state : DEFAULT_SELLER.state,
    pincode: str(r.pincode, 6).replace(/\D/g, ""),
    phone: str(r.phone, 20),
    email: str(r.email, 120),
    gstin: str(r.gstin, 15).toUpperCase().replace(/[^0-9A-Z]/g, ""),
    signature: str(r.signature, 1000),
    invoicePrefix: str(r.invoicePrefix, 8).toUpperCase().replace(/[^A-Z0-9]/g, "") || DEFAULT_SELLER.invoicePrefix,
    defaultGstRate: rate(r.defaultGstRate, DEFAULT_SELLER.defaultGstRate),
    defaultHsn: cleanHsn(r.defaultHsn),
    shippingTax: r.shippingTax === "fixed" || r.shippingTax === "none" ? r.shippingTax : "highest",
    shippingGstRate: rate(r.shippingGstRate, DEFAULT_SELLER.shippingGstRate),
  };
}

/* ------------------------------------------------------------------ */
/* Invoice numbers                                                    */
/* ------------------------------------------------------------------ */

export interface InvoiceInfo {
  /** e.g. GS/2026-27/0001 */
  number: string;
  /** Financial year, e.g. "2026-27" */
  fy: string;
  /** Running number inside that year and prefix */
  seq: number;
  prefix: string;
  /** Invoice date (ms) */
  at: number;
  /** Seller details as they were when the invoice was issued */
  seller: SellerInfo;
}

/** Indian financial year (April–March, India time) for a moment, e.g. "2026-27" */
export function financialYear(at: number) {
  const d = new Date(at + 5.5 * 3600e3); // IST
  const y = d.getUTCFullYear();
  const start = d.getUTCMonth() >= 3 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

export const formatInvoiceNo = (prefix: string, fy: string, seq: number) => `${prefix}/${fy}/${String(seq).padStart(4, "0")}`;

/** The next invoice for this prefix and year: one more than the highest already issued, so there are no gaps or repeats */
export function nextInvoice(orders: Pick<Order, "invoice">[], seller: SellerInfo, at: number): Omit<InvoiceInfo, "seller"> {
  const fy = financialYear(at);
  const prefix = seller.invoicePrefix;
  let max = 0;
  for (const o of orders) if (o.invoice && o.invoice.fy === fy && o.invoice.prefix === prefix) max = Math.max(max, o.invoice.seq);
  return { number: formatInvoiceNo(prefix, fy, max + 1), fy, seq: max + 1, prefix, at };
}

/** Orders get an invoice once confirmed (COD) or paid online, and never while awaiting payment or cancelled before that */
export function invoiceDue(o: Pick<Order, "status" | "payment" | "invoice">) {
  if (o.invoice) return false;
  if (o.status === "pending_payment" || o.status === "cancelled") return false;
  return o.status !== "placed" || o.payment.status === "paid";
}

/** Issue the invoice on an order (inside a storage transaction). Fills HSN / GST % on items that have none, then freezes them. */
export function issueInvoice(o: Order, all: Order[], seller: SellerInfo, at = Date.now()) {
  if (!invoiceDue(o)) return false;
  for (const it of o.items) {
    if (it.gstRate === undefined) it.gstRate = seller.defaultGstRate;
    if (!it.hsn) it.hsn = seller.defaultHsn;
  }
  o.invoice = { ...nextInvoice(all, seller, at), seller: { ...seller } };
  return true;
}

/* ------------------------------------------------------------------ */
/* Tax breakdown                                                      */
/* ------------------------------------------------------------------ */

export interface TaxLine {
  title: string;
  detail: string;
  hsn: string;
  sku?: string;
  qty: number;
  /** Price per unit as charged, GST included */
  unitPrice: number;
  /** Price × qty before the coupon */
  gross: number;
  /** This line's share of the coupon discount */
  discount: number;
  /** Value before GST */
  taxable: number;
  rate: number;
  cgst: number;
  sgst: number;
  igst: number;
  /** Line total, GST included (= gross − discount) */
  total: number;
}

export interface TaxBreakdown {
  /** true = CGST + SGST (same state), false = IGST */
  intraState: boolean;
  placeOfSupply: string;
  lines: TaxLine[];
  /** Delivery and COD charges, when there are any */
  charges: TaxLine[];
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalTax: number;
  total: number;
  /** Tax summary by rate, for the table at the bottom of the invoice */
  byRate: { rate: number; taxable: number; cgst: number; sgst: number; igst: number }[];
}

const r2 = (n: number) => Math.round(n * 100) / 100;

function taxLine(base: Omit<TaxLine, "taxable" | "cgst" | "sgst" | "igst" | "total">, intra: boolean): TaxLine {
  const total = r2(base.gross - base.discount);
  const taxable = r2(total / (1 + base.rate / 100));
  const tax = r2(total - taxable);
  const cgst = intra ? r2(tax / 2) : 0;
  return { ...base, taxable, cgst, sgst: intra ? r2(tax - cgst) : 0, igst: intra ? 0 : tax, total };
}

const sameState = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** GST breakdown of an order. Uses the invoice's frozen seller details when the invoice exists. */
export function taxBreakdown(o: Pick<Order, "items" | "couponDiscount" | "shipping" | "codFee" | "address" | "invoice">, sellerNow: SellerInfo): TaxBreakdown {
  const seller = o.invoice?.seller ?? sellerNow;
  const intra = sameState(seller.state, o.address.state);
  const items = o.items.filter((i) => i.qty > 0);
  const grossAll = items.reduce((t, i) => t + i.price * i.qty, 0);
  // the coupon is shared across items by value; the last item takes the rounding remainder
  let left = r2(o.couponDiscount || 0);
  const lines = items.map((it: OrderItem, i) => {
    const gross = r2(it.price * it.qty);
    const share = i === items.length - 1 ? left : grossAll ? r2(((o.couponDiscount || 0) * gross) / grossAll) : 0;
    left = r2(left - share);
    return taxLine(
      {
        title: it.title,
        detail: it.variantLabel,
        hsn: it.hsn || seller.defaultHsn,
        sku: it.sku,
        qty: it.qty,
        unitPrice: it.price,
        gross,
        discount: share,
        rate: it.gstRate ?? seller.defaultGstRate,
      },
      intra
    );
  });
  const chargeRate =
    seller.shippingTax === "none" ? 0 : seller.shippingTax === "fixed" ? seller.shippingGstRate : Math.max(0, ...lines.map((l) => l.rate));
  const charge = (title: string, amount: number) =>
    taxLine({ title, detail: "", hsn: "996812", qty: 1, unitPrice: amount, gross: amount, discount: 0, rate: chargeRate }, intra);
  const charges = [
    ...(o.shipping > 0 ? [charge("Delivery charges", o.shipping)] : []),
    ...(o.codFee > 0 ? [charge("Cash on Delivery charges", o.codFee)] : []),
  ];
  const all = [...lines, ...charges];
  const sum = (k: "taxable" | "cgst" | "sgst" | "igst" | "total") => r2(all.reduce((t, l) => t + l[k], 0));
  const rates = [...new Set(all.map((l) => l.rate))].sort((a, b) => a - b);
  const byRate = rates.map((rt) => {
    const ls = all.filter((l) => l.rate === rt);
    const s = (k: "taxable" | "cgst" | "sgst" | "igst") => r2(ls.reduce((t, l) => t + l[k], 0));
    return { rate: rt, taxable: s("taxable"), cgst: s("cgst"), sgst: s("sgst"), igst: s("igst") };
  });
  const cgst = sum("cgst"), sgst = sum("sgst"), igst = sum("igst");
  return {
    intraState: intra,
    placeOfSupply: o.address.state,
    lines,
    charges,
    taxable: sum("taxable"),
    cgst,
    sgst,
    igst,
    totalTax: r2(cgst + sgst + igst),
    total: sum("total"),
    byRate,
  };
}

/* ------------------------------------------------------------------ */
/* Amount in words (Indian numbering: thousand, lakh, crore)          */
/* ------------------------------------------------------------------ */

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function upto99(n: number) {
  return n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ""}`;
}
function upto999(n: number) {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  return [h ? `${ONES[h]} Hundred` : "", rest ? upto99(rest) : ""].filter(Boolean).join(" ");
}
function wholeWords(n: number): string {
  if (n === 0) return "Zero";
  const crore = Math.floor(n / 1e7);
  const lakh = Math.floor((n % 1e7) / 1e5);
  const thousand = Math.floor((n % 1e5) / 1e3);
  const rest = n % 1e3;
  return [
    crore ? `${crore > 99 ? wholeWords(crore) : upto99(crore)} Crore` : "",
    lakh ? `${upto99(lakh)} Lakh` : "",
    thousand ? `${upto99(thousand)} Thousand` : "",
    rest ? upto999(rest) : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/** 1234.5 → "Rupees One Thousand Two Hundred Thirty Four and Fifty Paise Only" */
export function amountInWords(amount: number) {
  const paiseAll = Math.round(Math.abs(amount) * 100);
  const rupees = Math.floor(paiseAll / 100);
  const paise = paiseAll % 100;
  return `Rupees ${wholeWords(rupees)}${paise ? ` and ${upto99(paise)} Paise` : ""} Only`;
}

/** Billing address for an order: the separate one if given, otherwise the delivery address */
export const billingOf = (o: Pick<Order, "billing" | "address">): Address => o.billing ?? o.address;
