import { deleteMedia, readContent, tx } from "@/lib/content";
import { REVIEW_MAX_IMAGES, REVIEW_MAX_TEXT, shortName, type ItemReview } from "@/data/orders";
import { isReviewPhoto } from "@/lib/reviews";

/**
 * A buyer writes (or changes) the review of one item in a delivered order.
 * Body: { orderId, key, item, rating, text, images, name }. New or changed reviews go live at once,
 * or wait for the admin's approval when "Publish reviews right away" is off.
 */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const rating = Math.round(Number(b.rating));
  const text = typeof b.text === "string" ? b.text.trim().slice(0, REVIEW_MAX_TEXT) : "";
  const images = (Array.isArray(b.images) ? b.images : []).filter((u): u is string => typeof u === "string" && isReviewPhoto(u)).slice(0, REVIEW_MAX_IMAGES);
  const name = typeof b.name === "string" ? b.name.trim().replace(/\s+/g, " ").slice(0, 40) : "";
  const item = Number(b.item);
  if (!(rating >= 1 && rating <= 5)) return Response.json({ error: "Please choose 1 to 5 stars." }, { status: 400 });
  if (text.length < 3 && !images.length) return Response.json({ error: "Please write a few words about the product." }, { status: 400 });

  const { settings } = await readContent();
  const res = await tx((db) => {
    const o = db.orders.find((x) => x.id === b.orderId && x.accessKey === b.key);
    if (!o) return { error: "Order not found.", status: 404 };
    if (o.status !== "delivered") return { error: "You can review items once your order is delivered.", status: 409 };
    const it = Number.isInteger(item) ? o.items[item] : undefined;
    if (!it) return { error: "Item not found.", status: 404 };
    const old = it.review?.images ?? [];
    const review: ItemReview = {
      rating,
      text,
      images,
      name: name || shortName(o.customer.name),
      place: (o.address.city ?? "").trim().slice(0, 40),
      at: Date.now(),
      // a review the admin hid stays hidden when the buyer edits it
      status: it.review?.status === "hidden" ? "hidden" : settings.reviewsAutoPublish ? "approved" : "pending",
    };
    it.review = review;
    return { ok: true as const, review, dropped: old.filter((u) => !images.includes(u)) };
  }, ["orders"]);
  if ("error" in res) return Response.json({ error: res.error }, { status: res.status });
  for (const u of res.dropped) await deleteMedia(u.split("/").pop()!).catch(() => undefined);
  return Response.json({ review: res.review });
}

/** The buyer removes their review. Body: { orderId, key, item } */
export async function DELETE(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const res = await tx((db) => {
    const o = db.orders.find((x) => x.id === b.orderId && x.accessKey === b.key);
    const it = o?.items[Number(b.item)];
    if (!o || !it) return { error: "Not found.", status: 404 };
    const imgs = it.review?.images ?? [];
    delete it.review;
    return { ok: true as const, imgs };
  }, ["orders"]);
  if ("error" in res) return Response.json({ error: res.error }, { status: res.status });
  for (const u of res.imgs) if (isReviewPhoto(u)) await deleteMedia(u.split("/").pop()!).catch(() => undefined);
  return Response.json({ ok: true });
}
