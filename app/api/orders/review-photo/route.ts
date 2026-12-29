import { randomBytes } from "crypto";
import { readOrders, saveMedia } from "@/lib/content";
import { MIME } from "@/lib/media";

const MAX_BYTES = 3 * 1024 * 1024;

/** Upload one photo for a review (form fields: orderId, key, file). Only for delivered orders. */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const orderId = String(form?.get("orderId") ?? "");
  const key = String(form?.get("key") ?? "");
  const file = form?.get("file");
  const o = (await readOrders()).find((x) => x.id === orderId && x.accessKey === key);
  if (!o) return Response.json({ error: "Order not found." }, { status: 404 });
  if (o.status !== "delivered") return Response.json({ error: "You can add photos once your order is delivered." }, { status: 409 });
  if (!file || typeof file === "string") return Response.json({ error: "No photo received." }, { status: 400 });
  const ext = Object.keys(MIME).find((k) => MIME[k] === file.type && (k === "jpg" || k === "png" || k === "webp"));
  if (!ext) return Response.json({ error: "Use a JPG, PNG or WebP photo." }, { status: 415 });
  if (file.size > MAX_BYTES) return Response.json({ error: "Photos must be under 3 MB." }, { status: 413 });

  const name = `review-${o.id.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 30)}-${randomBytes(4).toString("hex")}.${ext}`;
  await saveMedia(name, file.type, Buffer.from(await file.arrayBuffer()));
  return Response.json({ url: `/api/media/${name}` });
}
