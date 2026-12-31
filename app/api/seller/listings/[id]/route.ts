import { readContent, tx } from "@/lib/content";
import { requireSeller } from "@/lib/seller-auth";
import { editListing, listingKeys, setStock, stockFor } from "@/lib/seller-listings";

type Ctx = { params: Promise<{ id: string }> };

/** Edit, send for review, pause / resume, or change stock of one of the seller's products */
export async function PATCH(req: Request, { params }: Ctx) {
  const r = await requireSeller({ approved: true });
  if ("denied" in r) return r.denied;
  const { id } = await params;
  const b = (await req.json().catch(() => ({}))) as { product?: unknown; submit?: boolean; paused?: boolean; stock?: unknown };
  const { categories } = await readContent();
  const categoryIds = new Set(categories.map((c) => c.id));
  const now = Date.now();
  const res = await tx(
    (db) => {
      const l = db.listings.find((x) => x.id === id && x.sellerId === r.seller.id);
      if (!l) return { error: "Product not found.", status: 404 };
      if (b.product !== undefined) {
        const err = editListing(l, b.product, b.submit === true, categoryIds, now);
        if (err) return { error: err, status: 400 };
      } else if (b.submit === true && l.status !== "approved") {
        // send the saved draft as it is
        const err = editListing(l, l.draft, true, categoryIds, now);
        if (err) return { error: err, status: 400 };
      }
      if (typeof b.paused === "boolean") {
        l.paused = b.paused;
        l.updatedAt = now;
      }
      setStock(db.inventory, stockFor(l.draft, b.stock), listingKeys(l));
      return { listing: l };
    },
    ["listings", "inventory"]
  );
  if ("error" in res) return Response.json({ error: res.error }, { status: res.status });
  return Response.json(res);
}

/** Removes a product from the shop and the seller's list (past orders keep their copy) */
export async function DELETE(_req: Request, { params }: Ctx) {
  const r = await requireSeller({ approved: true });
  if ("denied" in r) return r.denied;
  const { id } = await params;
  const res = await tx(
    (db) => {
      const i = db.listings.findIndex((x) => x.id === id && x.sellerId === r.seller.id);
      if (i < 0) return null;
      const [l] = db.listings.splice(i, 1);
      for (const k of listingKeys(l)) delete db.inventory[k];
      return l;
    },
    ["listings", "inventory"]
  );
  if (!res) return Response.json({ error: "Product not found." }, { status: 404 });
  // photos are kept: past orders still show them
  return Response.json({ ok: true });
}
