import { deleteMedia, readOrders, tx } from "@/lib/content";
import { requireAdmin } from "@/lib/require-admin";
import { isReviewPhoto, reviewsOf } from "@/lib/reviews";

/** All buyer reviews, newest first */
export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  return Response.json({ reviews: reviewsOf(await readOrders()) });
}

/** Approve / hide one review. Body: { orderId, item, status: "approved" | "hidden" | "pending" } */
export async function PATCH(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const b = (await req.json().catch(() => ({}))) as { orderId?: string; item?: number; status?: string };
  if (b.status !== "approved" && b.status !== "hidden" && b.status !== "pending") return Response.json({ error: "Bad status." }, { status: 400 });
  const ok = await tx((db) => {
    const r = db.orders.find((o) => o.id === b.orderId)?.items[Number(b.item)]?.review;
    if (!r) return false;
    r.status = b.status as "approved" | "hidden" | "pending";
    return true;
  }, ["orders"]);
  if (!ok) return Response.json({ error: "Review not found." }, { status: 404 });
  return Response.json({ reviews: reviewsOf(await readOrders()) });
}

/** Delete one review and its photos. Body: { orderId, item } */
export async function DELETE(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const b = (await req.json().catch(() => ({}))) as { orderId?: string; item?: number };
  const imgs = await tx((db) => {
    const it = db.orders.find((o) => o.id === b.orderId)?.items[Number(b.item)];
    if (!it?.review) return null;
    const list = it.review.images;
    delete it.review;
    return list;
  }, ["orders"]);
  if (!imgs) return Response.json({ error: "Review not found." }, { status: 404 });
  for (const u of imgs) if (isReviewPhoto(u)) await deleteMedia(u.split("/").pop()!).catch(() => undefined);
  return Response.json({ reviews: reviewsOf(await readOrders()) });
}
