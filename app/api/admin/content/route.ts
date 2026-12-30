import { readContent, readContentRev, writeContentIf } from "@/lib/content";
import { requireAdmin } from "@/lib/require-admin";

export const dynamic = "force-dynamic";

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  const [content, rev] = await Promise.all([readContent(), readContentRev()]);
  return Response.json(content, { headers: { "X-Content-Rev": rev } });
}

export async function PUT(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || !Array.isArray((body as { products?: unknown }).products)) {
    return Response.json({ error: "Nothing was saved: the data looked incomplete." }, { status: 400 });
  }
  // the version this admin page started from; pages opened before this check existed send none
  const rev = req.headers.get("x-content-rev") ?? "";
  if (!rev) {
    return Response.json({ error: "This admin page is out of date. Reload it to keep editing.", conflict: true }, { status: 409 });
  }
  try {
    const res = await writeContentIf(body, rev);
    if (!res.ok) {
      return Response.json(
        { error: "The shop was changed in another admin tab or window. Reload to get the latest version.", conflict: true },
        { status: 409 }
      );
    }
    return Response.json({ ok: true }, { headers: { "X-Content-Rev": res.rev } });
  } catch (e) {
    console.error("[admin] save failed", e);
    return Response.json({ error: "Couldn't write content/store.json. Check the folder isn't read-only." }, { status: 500 });
  }
}
