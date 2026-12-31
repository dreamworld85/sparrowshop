import type { Inventory, Product } from "@/data/products";
import { applyPrices, cleanSellerProduct, listingProblems, needsReview, type Listing } from "@/data/sellers";
import { stockKeys } from "@/lib/seller-data";

export const MAX_STOCK = 99999;

/** Sets stock for the given keys, but only those in `allowed` */
export function setStock(inventory: Inventory, changes: unknown, allowed: Set<string>) {
  if (!changes || typeof changes !== "object") return 0;
  let n = 0;
  for (const [k, v] of Object.entries(changes as Record<string, unknown>)) {
    if (!allowed.has(k)) continue;
    const q = Math.round(Number(v));
    if (!Number.isFinite(q)) continue;
    inventory[k] = Math.max(0, Math.min(MAX_STOCK, q));
    n++;
  }
  return n;
}

/**
 * Applies a seller's edit to a listing.
 *  - prices always go live at once
 *  - content changes wait for review (submit = send now, otherwise kept as a draft)
 * Returns an error message, or null when saved.
 */
export function editListing(l: Listing, raw: unknown, submit: boolean, categoryIds: Set<string>, now: number): string | null {
  const draft: Product = cleanSellerProduct(raw, l.id, l.sellerId, l.createdAt);
  if (submit) {
    const problems = listingProblems(draft, categoryIds);
    if (problems.length) return `Before sending for review: ${problems.join(", ").toLowerCase()}.`;
  }
  l.draft = draft;
  if (l.live) l.live = applyPrices(l.live, draft);
  const changed = needsReview(draft, l.live);
  if (!changed && l.live) {
    // only prices changed (or nothing): the live version is up to date
    l.status = "approved";
    l.reviewNote = undefined;
  } else if (submit) {
    l.status = "pending";
    l.submittedAt = now;
    l.reviewNote = undefined;
  } else if (l.status !== "pending") {
    l.status = "draft";
  }
  l.updatedAt = now;
  return null;
}

/**
 * Stock from the product editor, keyed without the product id (it may not exist yet):
 * "" for a product without options, or the variant's part after "--" (e.g. "red-m").
 */
export function stockFor(p: Product, input: unknown): Record<string, number> {
  if (!input || typeof input !== "object") return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    const key = k === "" ? p.id : `${p.id}--${k}`;
    out[key] = Number(v);
  }
  return out;
}

/** Stock keys of every version of a listing */
export const listingKeys = (l: Listing) => new Set([...stockKeys(l.draft), ...(l.live ? stockKeys(l.live) : [])]);
