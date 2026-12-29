import { readContent, readMedia } from "@/lib/content";

/**
 * The store logo on a square of the header colour, for the Razorpay payment window.
 * Razorpay shows the logo inside a white box; filling the whole square with the
 * header colour makes the box blend in. Falls back to the plain logo if needed.
 */
export async function GET() {
  const { appearance: a } = await readContent();
  const logo = (a.headerLogo || a.footerLogo || "").trim();
  const bg = /^#[0-9a-f]{6}$/i.test(a.colors.header) ? a.colors.header : "#5b2bd0";
  const name = logo.match(/^\/api\/media\/([\w.-]+)$/)?.[1];
  const file = name ? await readMedia(name).catch(() => null) : null;
  if (!file) return logo ? Response.redirect(new URL(logo, process.env.SITE_URL || "http://localhost:3000"), 302) : new Response(null, { status: 404 });

  try {
    const sharp = (await import("sharp")).default;
    const SIZE = 256;
    const inner = Math.round(SIZE * 0.86);
    const fitted = await sharp(file.data).resize(inner, inner, { fit: "inside", withoutEnlargement: false }).png().toBuffer();
    const png = await sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: bg } })
      .composite([{ input: fitted, gravity: "center" }])
      .png()
      .toBuffer();
    return new Response(new Uint8Array(png), {
      headers: { "content-type": "image/png", "cache-control": "public, max-age=86400" },
    });
  } catch (e) {
    console.error("[payment-logo] couldn't build the logo, using the plain one", e);
    return new Response(new Uint8Array(file.data), { headers: { "content-type": file.mime, "cache-control": "public, max-age=3600" } });
  }
}
