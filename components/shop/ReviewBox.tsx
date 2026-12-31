"use client";

import { useRef, useState } from "react";
import { ImagePlus, LoaderCircle, MessageSquarePlus, Pencil, Star, Trash2, X } from "lucide-react";
import SmartImage from "@/components/SmartImage";
import { useStore } from "@/context/StoreContext";
import { REVIEW_MAX_IMAGES, REVIEW_MAX_TEXT, shortName, type ItemReview } from "@/data/orders";

const STATUS = {
  pending: { text: "Waiting for approval", cls: "bg-amber-50 text-amber-800" },
  approved: { text: "Published", cls: "bg-aura-sage text-aura-emerald" },
  hidden: { text: "Not shown on the site", cls: "bg-aura-canvas text-aura-muted" },
} as const;

/** Shrinks big phone photos before upload */
async function shrink(file: File): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const scale = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
  if (scale === 1 && file.size < 1.2 * 1024 * 1024) return file;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.85));
  return blob && blob.size < file.size ? blob : file;
}

/** Under each item of a delivered order: write, see, change or remove the buyer's review */
export default function ReviewBox({
  orderId,
  accessKey,
  item,
  buyerName,
  initial,
}: {
  orderId: string;
  accessKey: string;
  item: number;
  buyerName: string;
  initial?: ItemReview;
}) {
  const { notify } = useStore();
  const [review, setReview] = useState<ItemReview | undefined>(initial);
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [text, setText] = useState(initial?.text ?? "");
  const [images, setImages] = useState<string[]>(initial?.images ?? []);
  const [name, setName] = useState(initial?.name ?? shortName(buyerName));
  const [busy, setBusy] = useState<"" | "save" | "photo" | "delete">("");
  const [error, setError] = useState("");
  const picker = useRef<HTMLInputElement>(null);

  const addPhotos = async (files: File[]) => {
    setError("");
    setBusy("photo");
    const room = REVIEW_MAX_IMAGES - images.length;
    const added: string[] = [];
    for (const f of files.slice(0, room)) {
      try {
        const blob = await shrink(f);
        const form = new FormData();
        form.append("orderId", orderId);
        form.append("key", accessKey);
        form.append("file", new File([blob], f.name.replace(/\.[^.]+$/, "") + (blob === f ? "" : ".webp"), { type: blob.type || f.type }));
        const r = await fetch("/api/orders/review-photo", { method: "POST", body: form });
        const d = (await r.json().catch(() => ({}))) as { url?: string; error?: string };
        if (!r.ok || !d.url) throw new Error(d.error || "Upload failed.");
        added.push(d.url);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Upload failed.");
      }
    }
    setImages((x) => [...x, ...added].slice(0, REVIEW_MAX_IMAGES));
    setBusy("");
  };

  const save = async () => {
    setError("");
    if (!rating) return setError("Please tap the stars to rate it.");
    setBusy("save");
    const r = await fetch("/api/orders/review", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ orderId, key: accessKey, item, rating, text, images, name }),
    });
    const d = (await r.json().catch(() => ({}))) as { review?: ItemReview; error?: string };
    setBusy("");
    if (!r.ok || !d.review) return setError(d.error || "Couldn’t save your review.");
    setReview(d.review);
    setOpen(false);
    notify(d.review.status === "approved" ? "Thanks for your review! It's now on the product page." : "Thanks for your review! It will appear on the product page once approved.");
  };

  const remove = async () => {
    if (!window.confirm("Delete your review?")) return;
    setBusy("delete");
    const r = await fetch("/api/orders/review", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ orderId, key: accessKey, item }),
    });
    setBusy("");
    if (!r.ok) return notify("Couldn’t delete the review", undefined, "error");
    setReview(undefined);
    setRating(0);
    setText("");
    setImages([]);
  };

  if (!open && !review)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-aura-sage px-3 py-1.5 text-xs font-bold text-aura-emerald transition hover:brightness-95"
      >
        <MessageSquarePlus className="h-3.5 w-3.5" /> Rate &amp; review
      </button>
    );

  if (!open && review)
    return (
      <div className="mt-2 rounded-lg bg-aura-canvas p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex" aria-label={`${review.rating} out of 5 stars`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Star key={n} className={`h-3.5 w-3.5 ${n <= review.rating ? "fill-amber-400 text-amber-400" : "text-black/15"}`} />
            ))}
          </span>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS[review.status].cls}`}>{STATUS[review.status].text}</span>
          <span className="ml-auto flex gap-1">
            <button type="button" onClick={() => setOpen(true)} aria-label="Edit review" className="rounded p-1 text-aura-muted hover:text-aura-ink">
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={remove} disabled={busy === "delete"} aria-label="Delete review" className="rounded p-1 text-aura-muted hover:text-red-600">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </span>
        </div>
        {review.text && <p className="mt-1.5 line-clamp-3 text-sm text-aura-ink/85">{review.text}</p>}
      </div>
    );

  return (
    <div className="mt-3 rounded-lg border border-aura-line p-3">
      <p className="text-sm font-semibold text-aura-ink">How would you rate it?</p>
      <div className="mt-1 flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" onClick={() => setRating(n)} aria-label={`${n} star${n > 1 ? "s" : ""}`} className="p-0.5">
            <Star className={`h-7 w-7 transition ${n <= rating ? "fill-amber-400 text-amber-400" : "text-black/20 hover:text-amber-300"}`} />
          </button>
        ))}
      </div>

      <label className="mt-3 block">
        <span className="text-sm font-semibold text-aura-ink">Your review</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={REVIEW_MAX_TEXT}
          rows={3}
          placeholder="What did you like? How is the quality?"
          className="mt-1 w-full resize-y rounded-lg border border-black/10 px-3 py-2 text-sm outline-none focus:border-aura-emerald focus:ring-2 focus:ring-aura-emerald/15"
        />
      </label>

      <div className="mt-2">
        <span className="text-sm font-semibold text-aura-ink">
          Photos <span className="font-normal text-aura-muted">(optional, up to {REVIEW_MAX_IMAGES})</span>
        </span>
        <div className="mt-1 flex flex-wrap gap-2">
          {images.map((src) => (
            <span key={src} className="relative h-16 w-16 overflow-hidden rounded-md ring-1 ring-aura-line">
              <SmartImage src={src} alt="" category="more" className="h-full w-full" />
              <button
                type="button"
                onClick={() => setImages((x) => x.filter((u) => u !== src))}
                aria-label="Remove photo"
                className="absolute right-0.5 top-0.5 grid h-5 w-5 place-items-center rounded-full bg-black/60 text-white"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          {images.length < REVIEW_MAX_IMAGES && (
            <button
              type="button"
              onClick={() => picker.current?.click()}
              disabled={busy === "photo"}
              className="grid h-16 w-16 place-items-center rounded-md border border-dashed border-black/20 text-aura-muted hover:border-aura-emerald hover:text-aura-emerald"
              aria-label="Add photos"
            >
              {busy === "photo" ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
            </button>
          )}
          <input
            ref={picker}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            hidden
            onChange={(e) => {
              addPhotos(Array.from(e.target.files ?? []));
              e.target.value = "";
            }}
          />
        </div>
      </div>

      <label className="mt-3 block">
        <span className="text-sm font-semibold text-aura-ink">Name shown with your review</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          className="mt-1 h-10 w-full rounded-lg border border-black/10 px-3 text-sm outline-none focus:border-aura-emerald focus:ring-2 focus:ring-aura-emerald/15"
        />
      </label>

      {error && <p className="mt-2 text-xs font-semibold text-red-600">{error}</p>}

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={save}
          disabled={!!busy}
          className="inline-flex items-center gap-1.5 rounded-full bg-aura-emerald px-4 py-2 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-60"
        >
          {busy === "save" && <LoaderCircle className="h-4 w-4 animate-spin" />} Submit review
        </button>
        <button type="button" onClick={() => setOpen(false)} className="rounded-full px-4 py-2 text-sm font-semibold text-aura-muted hover:text-aura-ink">
          Cancel
        </button>
      </div>
    </div>
  );
}
