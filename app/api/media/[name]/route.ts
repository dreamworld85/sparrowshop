import { SAFE_NAME } from "@/lib/media";
import { readMedia } from "@/lib/content";

/** Serves photos uploaded from the admin or account page (stored in MySQL, or in /uploads without a database). */
export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!SAFE_NAME.test(name)) return new Response("Not found", { status: 404 });
  const file = await readMedia(name).catch(() => null);
  if (!file) {
    // on your computer only: photos that live on the real shop are shown from there (MEDIA_FALLBACK_URL=https://eversell.in)
    const fallback = process.env.NODE_ENV !== "production" ? process.env.MEDIA_FALLBACK_URL : "";
    if (fallback && /^https:\/\//.test(fallback)) return Response.redirect(`${fallback.replace(/\/$/, "")}/api/media/${name}`, 307);
    return new Response("Not found", { status: 404 });
  }
  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.mime,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
