import { readContent, tx } from "@/lib/content";
import { requireAdmin } from "@/lib/require-admin";
import { listingProblems } from "@/data/sellers";

/**
 * Admin review of a seller product:
 *   { action: "approve" }              the draft goes live on the shop
 *   { action: "reject", note }         back to the seller with what to change (live version, if any, stays)
 *   { action: "unpublish", note }      takes the live version off the shop
 *   { action: "category", category }   moves it to one of the shop's categories (clears the seller's suggestion)
 * "approve" may also carry { category } to set it in the same step.
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await params;
  const b = (await req.json().catch(() => ({}))) as { action?: "approve" | "reject" | "unpublish" | "category"; note?: string; category?: string };
  const note = String(b.note ?? "").trim().slice(0, 500) || undefined;
  const { categories } = await readContent();
  const categoryIds = new Set(categories.map((c) => c.id));
  const res = await tx((db) => {
    const l = db.listings.find((x) => x.id === id);
    if (!l) return { error: "Product not found.", status: 404 };
    const now = Date.now();
    if (b.category !== undefined) {
      if (!categoryIds.has(b.category)) return { error: "That category doesn't exist yet. Wait a moment for it to save, then try again.", status: 400 };
      l.draft.category = b.category;
      delete l.draft.suggestedCategory;
      if (l.live) {
        l.live.category = b.category;
        delete l.live.suggestedCategory;
      }
    }
    if (b.action === "category") {
      if (b.category === undefined) return { error: "Choose a category.", status: 400 };
    } else if (b.action === "approve") {
      if (!categoryIds.has(l.draft.category)) return { error: "Choose a shop category for this product first.", status: 400 };
      const problems = listingProblems(l.draft, categoryIds);
      if (problems.length) return { error: `Can't approve yet: ${problems.join(", ").toLowerCase()}.`, status: 400 };
      l.live = JSON.parse(JSON.stringify(l.draft));
      l.status = "approved";
      l.approvedAt = now;
      l.reviewNote = undefined;
    } else if (b.action === "reject") {
      if (!note) return { error: "Tell the seller what to change.", status: 400 };
      l.status = "rejected";
      l.reviewNote = note;
    } else if (b.action === "unpublish") {
      l.live = undefined;
      l.status = "rejected";
      l.reviewNote = note ?? "Taken off the shop by EVERSELL.";
    } else return { error: "Unknown action.", status: 400 };
    l.updatedAt = now;
    return { listing: l };
  }, ["listings"]);
  if ("error" in res) return Response.json({ error: res.error }, { status: res.status });
  return Response.json(res);
}
