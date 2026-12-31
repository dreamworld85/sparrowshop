import { randomBytes } from "crypto";
import { requireSeller } from "@/lib/seller-auth";
import { MAX_UPLOAD_BYTES, MIME } from "@/lib/media";
import { saveMedia } from "@/lib/content";

/** Product photos for approved sellers */
export async function POST(req: Request) {
  const r = await requireSeller({ approved: true });
  if ("denied" in r) return r.denied;
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || typeof file === "string") return Response.json({ error: "No image received." }, { status: 400 });
  const ext = Object.keys(MIME).find((k) => MIME[k] === file.type);
  if (!ext) return Response.json({ error: "Use a JPG, PNG, WebP, GIF or AVIF image." }, { status: 415 });
  if (file.size > MAX_UPLOAD_BYTES) return Response.json({ error: "Images must be under 8 MB." }, { status: 413 });
  const name = `seller-${r.seller.id.replace(/[^a-z0-9]/g, "").slice(-8)}-${randomBytes(5).toString("hex")}.${ext === "jpeg" ? "jpg" : ext}`;
  await saveMedia(name, file.type, Buffer.from(await file.arrayBuffer()));
  return Response.json({ url: `/api/media/${name}` });
}
