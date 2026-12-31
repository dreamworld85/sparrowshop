"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Check, LoaderCircle, Search } from "lucide-react";
import { Button, Field, Modal, inputCls } from "@/components/admin/ui";
import { uniqueId, useAdmin } from "@/components/admin/AdminContext";
import SmartImage from "@/components/SmartImage";
import { formatPrice, hasVariants, slugify, type Product } from "@/data/products";
import { LISTING_STATUS_LABEL, type Listing, type ListingStatus, type SellerStatus } from "@/data/sellers";

type Row = Listing & { seller: { id: string; storeName: string; status: SellerStatus }; categoryLabel: string; stock: number };

const priceText = (p: Product) => (hasVariants(p) ? `${formatPrice(Math.min(...p.variants.map((v) => v.price)))}–${formatPrice(Math.max(...p.variants.map((v) => v.price)))}` : formatPrice(p.price));

/** Admin → Seller products: approve what sellers send before it reaches the shop */
export default function SellerProductsView() {
  const { notify, content } = useAdmin();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [filter, setFilter] = useState<ListingStatus | "live" | "all">("pending");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await fetch("/api/admin/listings", { cache: "no-store" }).catch(() => null);
    setRows(r?.ok ? await r.json() : []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (rows ?? []).filter((l) => {
      if (t && !l.draft.title.toLowerCase().includes(t) && !l.seller.storeName.toLowerCase().includes(t)) return false;
      if (filter === "all") return true;
      if (filter === "live") return !!l.live && !l.paused;
      return l.status === filter;
    });
  }, [rows, filter, q]);
  const waiting = (rows ?? []).filter((l) => l.status === "pending").length;
  const current = rows?.find((l) => l.id === open) ?? null;
  const catLabel = (id: string) => content.categories.find((c) => c.id === id)?.label ?? "No category";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-aura-ink">Seller products</h1>
        <p className="text-sm text-aura-muted">
          Products from marketplace sellers. Nothing reaches the shop until you approve it. Price and stock changes on approved products go live without review.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-aura-muted" />
          <input className={`${inputCls} h-10 pl-9`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Product or seller" aria-label="Search seller products" />
        </label>
        {(
          [
            ["pending", "To review"],
            ["live", "Live"],
            ["rejected", "Changes asked"],
            ["draft", "Seller drafts"],
            ["all", "All"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} onClick={() => setFilter(id)} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${filter === id ? "bg-aura-emerald text-white" : "bg-white text-aura-ink hover:bg-black/5"}`}>
            {label}
            {id === "pending" && waiting > 0 && <span className="ml-1.5 rounded-full bg-aura-terracotta px-1.5 text-xs text-white">{waiting}</span>}
          </button>
        ))}
      </div>

      {!rows ? (
        <div className="grid place-items-center py-16">
          <LoaderCircle className="h-7 w-7 animate-spin text-aura-emerald" />
        </div>
      ) : list.length === 0 ? (
        <p className="rounded-lg bg-white px-5 py-10 text-center text-sm text-aura-muted">{filter === "pending" ? "Nothing waiting for review." : "No seller products here."}</p>
      ) : (
        <ul className="divide-y divide-aura-line overflow-hidden rounded-xl border border-black/5 bg-white">
          {list.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center gap-3 px-3 py-3 sm:flex-nowrap">
              <span className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-aura-canvas">
                <SmartImage src={l.draft.image} alt="" category={l.draft.category} className="h-full w-full" />
              </span>
              <div className="min-w-0 flex-1 basis-48">
                <p className="truncate font-semibold text-aura-ink">{l.draft.title}</p>
                <p className="text-xs text-aura-muted">
                  {l.seller.storeName} · {l.categoryLabel} · {priceText(l.draft)} · {l.stock} in stock
                </p>
              </div>
              <span className="shrink-0 text-xs font-semibold text-aura-muted">
                {l.live && l.status === "pending" ? "Live · edit to review" : l.paused ? "Paused by seller" : LISTING_STATUS_LABEL[l.status]}
              </span>
              <Button variant={l.status === "pending" ? "primary" : "outline"} className="h-9 shrink-0" onClick={() => setOpen(l.id)}>
                {l.status === "pending" ? "Review" : "Open"}
              </Button>
            </li>
          ))}
        </ul>
      )}

      {current && (
        <ReviewModal
          l={current}
          catLabel={catLabel}
          onClose={() => setOpen(null)}
          onDone={(m) => {
            notify(m);
            setOpen(null);
            load();
          }}
        />
      )}
    </div>
  );
}

function ReviewModal({ l, catLabel, onClose, onDone }: { l: Row; catLabel: (id: string) => string; onClose: () => void; onDone: (m: string) => void }) {
  const { content, update, whenSaved, notify } = useAdmin();
  const [note, setNote] = useState("");
  const asked = l.draft.suggestedCategory;
  // the shop category it goes in (the seller's choice, or one the admin picks / creates)
  const [cat, setCat] = useState(l.draft.category);
  const [newCat, setNewCat] = useState({ main: asked?.main ?? "", sub: asked?.sub ?? "" });
  const tops = content.categories.filter((c) => !c.parent);
  const createCategory = async () => {
    const main = newCat.main.trim();
    const sub = newCat.sub.trim();
    if (!main) return;
    let mainId = "";
    let pick = "";
    update((d) => {
      const same = (a: string, b: string) => a.trim().toLowerCase() === b.toLowerCase();
      let m = d.categories.find((c) => !c.parent && same(c.label, main));
      if (!m) {
        m = { id: uniqueId(slugify(main), d.categories.map((c) => c.id)), label: main, image: "", tint: "bg-[#ebe2fb]", hidden: false };
        d.categories.push(m);
      }
      mainId = m.id;
      pick = m.id;
      if (sub) {
        let s2 = d.categories.find((c) => c.parent === m!.id && same(c.label, sub));
        if (!s2) {
          s2 = { id: uniqueId(slugify(sub), d.categories.map((c) => c.id)), label: sub, image: "", tint: "bg-aura-sand", hidden: false, parent: m.id };
          d.categories.push(s2);
        }
        pick = s2.id;
      }
    });
    setBusy("create");
    await whenSaved();
    setBusy("");
    setCat(pick || mainId);
    notify(`Category ${[main, sub].filter(Boolean).join(" › ")} is ready. You can edit it in Categories.`);
  };
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const p = l.draft;
  const before = l.live;
  const act = async (action: "approve" | "reject" | "unpublish" | "category") => {
    setBusy(action);
    setError("");
    const body = { action, note, ...(cat && cat !== l.draft.category ? { category: cat } : {}) };
    const r = await fetch(`/api/admin/listings/${l.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    setBusy("");
    if (!r?.ok) return setError(r ? (await r.json().catch(() => ({}))).error || "Couldn't save." : "Couldn't reach the server.");
    onDone(
      action === "approve"
        ? "Approved: it's on the shop now."
        : action === "reject"
          ? "Sent back to the seller."
          : action === "category"
            ? "Category changed."
            : "Taken off the shop."
    );
  };
  const diff = (k: keyof Product) => before && JSON.stringify(before[k] ?? null) !== JSON.stringify(p[k] ?? null);
  const mark = (k: keyof Product) => (diff(k) ? "rounded bg-amber-100 px-1" : "");

  return (
    <Modal
      title={p.title}
      onClose={onClose}
      wide
      footer={
        <>
          {error && <p className="mr-auto self-center text-sm font-medium text-red-600">{error}</p>}
          {l.live && (
            <Button variant="danger" onClick={() => act("unpublish")} disabled={!!busy}>
              Take off the shop
            </Button>
          )}
          {l.status !== "approved" && (
            <Button variant="outline" onClick={() => act("reject")} disabled={!!busy || !note.trim()} title={!note.trim() ? "Write what to change first" : undefined}>
              Ask for changes
            </Button>
          )}
          {l.status !== "approved" && (
            <Button onClick={() => act("approve")} disabled={!!busy}>
              {busy === "approve" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Approve & publish
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-5">
        <p className="text-sm text-aura-muted">
          From <b className="text-aura-ink">{l.seller.storeName}</b>
          {l.seller.status !== "approved" && <span className="font-semibold text-red-600"> (seller is not approved: products stay hidden)</span>}
          {before ? " · This product is live; highlighted parts changed." : " · New product"}
        </p>
        <div className="grid gap-5 sm:grid-cols-[220px_minmax(0,1fr)]">
          <div className="space-y-2">
            <div className={`aspect-square overflow-hidden rounded-lg bg-aura-canvas ${diff("image") ? "ring-4 ring-amber-300" : ""}`}>
              <SmartImage src={p.image} alt={p.title} category={p.category} className="h-full w-full" />
            </div>
            {p.gallery.length > 0 && (
              <div className={`grid grid-cols-4 gap-1 ${diff("gallery") ? "rounded ring-2 ring-amber-300" : ""}`}>
                {p.gallery.map((g) => (
                  <a key={g} href={g} target="_blank" rel="noreferrer" className="aspect-square overflow-hidden rounded bg-aura-canvas">
                    <SmartImage src={g} alt="" category={p.category} className="h-full w-full" />
                  </a>
                ))}
              </div>
            )}
          </div>
          <dl className="space-y-3 text-sm">
            <Row2 label="Name">
              <span className={mark("title")}>{p.title}</span>
              {diff("title") && <span className="block text-xs text-aura-muted">Was: {before!.title}</span>}
            </Row2>
            <Row2 label="Category">
              {asked ? (
                <span className="rounded bg-sky-50 px-1.5 py-0.5 font-semibold text-sky-800">
                  Seller asked for a new one: {[asked.main, asked.sub].filter(Boolean).join(" › ")}
                </span>
              ) : (
                <span className={mark("category")}>{catLabel(p.category)}</span>
              )}
            </Row2>
            <Row2 label="Price">
              {priceText(p)}
              {!hasVariants(p) && p.mrp > p.price && <span className="text-aura-muted"> (MRP {formatPrice(p.mrp)})</span>}
            </Row2>
            {p.options.length > 0 && (
              <Row2 label="Options">
                <span className={mark("options")}>{p.options.map((o) => `${o.name}: ${o.values.map((v) => v.label).join(", ")}`).join(" · ")}</span>
              </Row2>
            )}
            {p.description && (
              <Row2 label="Short description">
                <span className={mark("description")}>{p.description}</span>
              </Row2>
            )}
            {p.highlights.length > 0 && (
              <Row2 label="Highlights">
                <ul className={`list-disc pl-4 ${mark("highlights")}`}>
                  {p.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              </Row2>
            )}
            {p.details && (
              <Row2 label="Details">
                <p className={`whitespace-pre-line ${mark("details")}`}>{p.details}</p>
              </Row2>
            )}
            <Row2 label="COD / returns">
              {p.codAvailable !== false ? "COD yes" : "No COD"} · {p.returnsAvailable !== false ? "Returns yes" : "No returns"}
              {p.hsn ? ` · HSN ${p.hsn}` : ""}
              {p.gstRate !== undefined ? ` · GST ${p.gstRate}%` : ""}
            </Row2>
          </dl>
        </div>
        <section className="space-y-3 rounded-lg bg-aura-canvas p-4">
          <p className="text-sm font-semibold text-aura-ink">Shop category</p>
          <select className={inputCls} value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Shop category">
            <option value="">Choose a category…</option>
            {tops.map((m) => {
              const subs = content.categories.filter((c) => c.parent === m.id);
              return (
                <optgroup key={m.id} label={m.label}>
                  <option value={m.id}>{m.label}</option>
                  {subs.map((x) => (
                    <option key={x.id} value={x.id}>
                      {m.label} › {x.label}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </select>
          {asked && (
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
              <Field label="New main category">
                <input className={inputCls} value={newCat.main} onChange={(e) => setNewCat({ ...newCat, main: e.target.value })} maxLength={60} />
              </Field>
              <Field label="New subcategory (optional)">
                <input className={inputCls} value={newCat.sub} onChange={(e) => setNewCat({ ...newCat, sub: e.target.value })} maxLength={60} />
              </Field>
              <Button variant="outline" onClick={createCategory} disabled={!newCat.main.trim() || !!busy}>
                {busy === "create" && <LoaderCircle className="h-4 w-4 animate-spin" />} Create & use
              </Button>
              <p className="text-xs text-aura-muted sm:col-span-3">
                Edit the names if needed. An existing category with the same name is reused, not doubled. Or pick an existing one above instead.
              </p>
            </div>
          )}
          {l.status === "approved" && cat !== l.draft.category && cat && (
            <Button variant="outline" onClick={() => act("category")} disabled={!!busy}>
              Move to this category
            </Button>
          )}
        </section>
        {l.status !== "approved" && (
          <Field label="Note to the seller" hint="Needed when asking for changes, e.g. “Use a photo on a plain background”.">
            <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
          </Field>
        )}
        {l.reviewNote && <p className="text-xs text-aura-muted">Last note: {l.reviewNote}</p>}
      </div>
    </Modal>
  );
}

function Row2({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[120px_minmax(0,1fr)] gap-2">
      <dt className="text-xs font-semibold uppercase tracking-wide text-aura-muted">{label}</dt>
      <dd className="text-aura-ink">{children}</dd>
    </div>
  );
}
