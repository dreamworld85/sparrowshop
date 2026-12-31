import { readOrders, readCustomers } from "@/lib/content";
import type { Testimonial } from "@/data/products";
import type { Customer, Order } from "@/data/orders";

/** Approved buyer reviews, as testimonials for the product pages (newest first). */
export async function approvedReviews(): Promise<Testimonial[]> {
  const [orders, customers] = await Promise.all([readOrders(), readCustomers().catch((): Customer[] => [])]);
  const avatar = new Map<string, string>(customers.map((c) => [c.id, c.avatar ?? ""] as [string, string]));
  const out: (Testimonial & { at: number })[] = [];
  for (const o of orders) {
    o.items.forEach((it, i) => {
      const r = it.review;
      if (!r || r.status !== "approved") return;
      out.push({
        id: `r-${o.id}-${i}`,
        name: r.name,
        photo: (o.customerId && avatar.get(o.customerId)) || "",
        place: r.place,
        text: r.text,
        rating: r.rating,
        images: r.images,
        product: it.productId,
        active: true,
        verified: true,
        at: r.at,
      });
    });
  }
  return out.sort((a, b) => b.at - a.at).map(({ at: _at, ...t }) => t);
}

/** Real star rating and review count per product, from published buyer reviews */
export function reviewStats(orders: Order[]): Map<string, { rating: number; count: number }> {
  const sum = new Map<string, { total: number; count: number }>();
  for (const o of orders)
    for (const it of o.items) {
      if (it.review?.status !== "approved") continue;
      const s = sum.get(it.productId) ?? { total: 0, count: 0 };
      s.total += it.review.rating;
      s.count += 1;
      sum.set(it.productId, s);
    }
  return new Map([...sum].map(([id, s]) => [id, { rating: Math.round((s.total / s.count) * 10) / 10, count: s.count }]));
}

export interface AdminReview {
  orderId: string;
  item: number;
  productId: string;
  productTitle: string;
  image: string;
  category: string;
  rating: number;
  text: string;
  images: string[];
  name: string;
  place: string;
  at: number;
  status: "pending" | "approved" | "hidden";
}

export function reviewsOf(orders: Order[]): AdminReview[] {
  const out: AdminReview[] = [];
  for (const o of orders)
    o.items.forEach((it, i) => {
      if (it.review)
        out.push({ orderId: o.id, item: i, productId: it.productId, productTitle: it.title, image: it.image, category: it.category, ...it.review });
    });
  return out.sort((a, b) => b.at - a.at);
}

/** A review photo name this store made, safe to delete */
export const isReviewPhoto = (url: string) => /^\/api\/media\/review-[a-z0-9-]{1,80}\.(jpg|png|webp)$/.test(url);
