"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, Check, EyeOff, LoaderCircle, Star, Trash2 } from "lucide-react";
import SmartImage from "@/components/SmartImage";
import { useAdmin } from "@/components/admin/AdminContext";
import { Toggle } from "@/components/admin/ui";

interface AdminReview {
  orderId: string;
  item: number;
  productId: string;
  productTitle: string;
  image: string;
  category: string;
  rating: number;
  text: string;
  images: string[];
  name: string;
  place: string;
  at: number;
  status: "pending" | "approved" | "hidden";
}

const TABS = [
  { id: "pending", label: "Waiting" },
  { id: "approved", label: "Published" },
  { id: "hidden", label: "Hidden" },
  { id: "all", label: "All" },
] as const;

const STATUS = {
  pending: { text: "Waiting for approval", cls: "bg-amber-50 text-amber-800" },
  approved: { text: "Published", cls: "bg-aura-sage text-aura-emerald" },
  hidden: { text: "Hidden", cls: "bg-aura-canvas text-aura-muted" },
} as const;

const when = (t: number) => new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** Reviews written by buyers after delivery. Nothing shows on the site until it's approved here. */
export default function CustomerReviews() {
  const { notify, ask, content, update } = useAdmin();
  const [list, setList] = useState<AdminReview[] | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("pending");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/reviews", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => (d.reviews ? setList(d.reviews) : setError(d.error || "Couldn’t load reviews.")))
      .catch(() => setError("Couldn’t load reviews."));
  }, []);

  const call = async (r: AdminReview, method: "PATCH" | "DELETE", status?: AdminReview["status"]) => {
    const id = `${r.orderId}-${r.item}`;
    setBusy(id);
    try {
      const res = await fetch("/api/admin/reviews", {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ orderId: r.orderId, item: r.item, status }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.reviews) throw new Error(d.error || "Couldn’t update.");
      setList(d.reviews);
      notify(method === "DELETE" ? "Review deleted" : status === "approved" ? "Review published on the product page" : "Review hidden");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Couldn’t update.");
    } finally {
      setBusy("");
    }
  };
  const remove = async (r: AdminReview) => {
    if (await ask({ title: "Delete this review?", body: `${r.name}’s review and its photos will be removed. This can’t be undone.`, confirm: "Delete", danger: true }))
      call(r, "DELETE");
  };

  const count = (s: string) => (list ?? []).filter((r) => s === "all" || r.status === s).length;
  const shown = (list ?? []).filter((r) => tab === "all" || r.status === tab);

  return (
    <section className="rounded-lg border border-black/5 bg-white">
      <div className="flex flex-wrap items-center gap-3 border-b border-aura-line px-4 py-3">
        <h2 className="flex items-center gap-2 font-bold text-aura-ink">
          <BadgeCheck className="h-4 w-4 text-aura-emerald" /> Customer reviews
        </h2>
        <p className="text-xs text-aura-muted">
          From buyers after delivery · shown under &ldquo;What our customers say&rdquo; with a &ldquo;Verified buyer&rdquo; badge, and counted in the product&rsquo;s stars
        </p>
        <label className="flex items-center gap-2 text-xs font-semibold text-aura-ink">
          Publish right away
          <Toggle
            label="Publish buyer reviews right away"
            checked={content.settings.reviewsAutoPublish}
            onChange={(v) => update((d) => void (d.settings.reviewsAutoPublish = v))}
            onLabel="On"
            offLabel="Off"
          />
        </label>
        <div className="ml-auto flex gap-1 rounded-lg bg-aura-canvas p-1 text-sm font-semibold">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-md px-3 py-1.5 transition ${tab === t.id ? "bg-white text-aura-emerald shadow-sm" : "text-aura-muted"}`}
            >
              {t.label}
              {list && <span className="ml-1 text-xs opacity-70">{count(t.id)}</span>}
            </button>
          ))}
        </div>
      </div>

      {!list && !error && (
        <p className="flex items-center gap-2 px-4 py-6 text-sm text-aura-muted">
          <LoaderCircle className="h-4 w-4 animate-spin" /> Loading…
        </p>
      )}
      {error && <p className="px-4 py-6 text-sm text-red-700">{error}</p>}
      {list && !shown.length && (
        <p className="px-4 py-8 text-center text-sm text-aura-muted">
          {tab === "pending" ? "No reviews waiting. Buyers can review from their order page once an order is delivered." : "Nothing here."}
        </p>
      )}

      <ul className="divide-y divide-aura-line">
        {shown.map((r) => {
          const id = `${r.orderId}-${r.item}`;
          return (
            <li key={id} className="grid gap-3 p-4 md:grid-cols-[1fr_auto]">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <SmartImage src={r.image} alt="" category={r.category} className="h-9 w-9 shrink-0 rounded" />
                  <p className="min-w-0 truncate text-xs text-aura-muted">
                    <span className="font-semibold text-aura-ink">{r.productTitle}</span> · Order {r.orderId}
                  </p>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="flex" aria-label={`${r.rating} out of 5 stars`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star key={n} className={`h-4 w-4 ${n <= r.rating ? "fill-amber-400 text-amber-400" : "text-black/15"}`} />
                    ))}
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS[r.status].cls}`}>{STATUS[r.status].text}</span>
                </div>
                {r.text && <p className="mt-1.5 whitespace-pre-line text-sm text-aura-ink/85">{r.text}</p>}
                {r.images.length > 0 && (
                  <div className="mt-2 flex gap-2">
                    {r.images.map((src) => (
                      <a key={src} href={src} target="_blank" rel="noreferrer" className="h-16 w-16 overflow-hidden rounded-md ring-1 ring-aura-line">
                        <SmartImage src={src} alt="" category="more" className="h-full w-full" />
                      </a>
                    ))}
                  </div>
                )}
                <p className="mt-2 text-xs text-aura-muted">
                  {r.name}
                  {r.place ? `, ${r.place}` : ""} · {when(r.at)}
                </p>
              </div>
              <div className="flex items-start gap-2 md:flex-col md:items-stretch">
                {r.status !== "approved" && (
                  <button
                    type="button"
                    disabled={busy === id}
                    onClick={() => call(r, "PATCH", "approved")}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-aura-emerald px-3 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60"
                  >
                    <Check className="h-4 w-4" /> Publish
                  </button>
                )}
                {r.status !== "hidden" && (
                  <button
                    type="button"
                    disabled={busy === id}
                    onClick={() => call(r, "PATCH", "hidden")}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-aura-ink ring-1 ring-aura-line hover:bg-aura-canvas disabled:opacity-60"
                  >
                    <EyeOff className="h-4 w-4" /> Hide
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy === id}
                  onClick={() => remove(r)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-red-600 ring-1 ring-aura-line hover:bg-red-50 disabled:opacity-60"
                >
                  <Trash2 className="h-4 w-4" /> Delete
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
