"use client";

import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { ImagePlus, LoaderCircle, Trash2, X } from "lucide-react";
import SmartImage from "@/components/SmartImage";
import { TINTS, categoryTree, type Category } from "@/data/products";

/* ------------------------------------------------------------------ */
/* Small form primitives                                               */
/* ------------------------------------------------------------------ */

export const inputCls =
  "h-11 w-full rounded-lg border border-black/10 bg-white px-3 text-[15px] text-aura-ink outline-none transition placeholder:text-aura-muted/70 focus:border-aura-emerald focus:ring-2 focus:ring-aura-emerald/15 disabled:bg-aura-canvas";

export function Field({
  label,
  hint,
  error,
  children,
  className = "",
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-sm font-semibold text-aura-ink">{label}</span>
      {children}
      {error ? (
        <span className="mt-1 block text-xs font-medium text-red-600">{error}</span>
      ) : hint ? (
        <span className="mt-1 block text-xs text-aura-muted">{hint}</span>
      ) : null}
    </label>
  );
}

type BtnVariant = "primary" | "accent" | "ghost" | "danger" | "outline";
const btnVariants: Record<BtnVariant, string> = {
  primary: "bg-aura-emerald text-white hover:bg-aura-deep",
  accent: "bg-aura-terracotta text-white hover:bg-aura-terracotta-dark",
  ghost: "text-aura-ink hover:bg-black/5",
  outline: "border border-black/10 bg-white text-aura-ink hover:border-aura-emerald/40 hover:text-aura-emerald",
  danger: "text-red-600 hover:bg-red-50",
};

export function Button({
  variant = "primary",
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant }) {
  return (
    <button
      type="button"
      {...rest}
      className={`inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aura-terracotta disabled:cursor-not-allowed disabled:opacity-50 ${btnVariants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function IconButton({
  label,
  children,
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg text-aura-muted transition hover:bg-black/5 hover:text-aura-ink disabled:pointer-events-none disabled:opacity-30 ${className}`}
    >
      {children}
    </button>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  onLabel = "Live",
  offLabel = "Draft",
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  onLabel?: string;
  offLabel?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2 rounded-full py-1 text-xs font-semibold"
    >
      <span className={`relative h-6 w-10 rounded-full transition ${checked ? "bg-aura-emerald" : "bg-black/15"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "left-[18px]" : "left-0.5"}`} />
      </span>
      <span className={`w-12 text-left ${checked ? "text-aura-emerald" : "text-aura-muted"}`}>{checked ? onLabel : offLabel}</span>
    </button>
  );
}

/** <option>s for a category <select>: main categories with their subcategories grouped under them */
export function CategoryOptions({ categories }: { categories: Category[] }) {
  return (
    <>
      {categoryTree(categories).map(({ cat, subs }) =>
        subs.length ? (
          <optgroup key={cat.id} label={cat.label}>
            <option value={cat.id}>
              {cat.label} (general){cat.hidden ? " (hidden)" : ""}
            </option>
            {subs.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
                {s.hidden || cat.hidden ? " (hidden)" : ""}
              </option>
            ))}
          </optgroup>
        ) : (
          <option key={cat.id} value={cat.id}>
            {cat.label}
            {cat.hidden ? " (hidden)" : ""}
          </option>
        )
      )}
    </>
  );
}

export function TintPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Background colour">
      {TINTS.map((t) => (
        <button
          key={t.cls}
          type="button"
          role="radio"
          aria-checked={value === t.cls}
          title={t.name}
          onClick={() => onChange(t.cls)}
          className={`h-8 w-8 rounded-full border transition ${
            value === t.cls ? "border-aura-emerald ring-2 ring-aura-emerald ring-offset-2" : "border-black/10 hover:scale-110"
          }`}
          style={{ background: t.hex }}
        >
          <span className="sr-only">{t.name}</span>
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */

export function Modal({
  title,
  onClose,
  children,
  footer,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-6" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className={`flex max-h-[94vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-xl ${wide ? "sm:max-w-4xl" : "sm:max-w-lg"}`}
      >
        <div className="flex items-center justify-between border-b border-aura-line px-5 py-4">
          <h2 className="text-lg font-bold text-aura-ink">{title}</h2>
          <IconButton label="Close" onClick={onClose}>
            <X className="h-5 w-5" />
          </IconButton>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-aura-line bg-aura-canvas px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Image upload                                                        */
/* ------------------------------------------------------------------ */

const MAX_EDGE = 1600;

/** Shrinks big phone photos before upload (keeps GIFs untouched). */
async function prepare(file: File): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
  if (scale === 1 && file.size < 1.5 * 1024 * 1024) return file;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.86));
  return blob && blob.size < file.size ? blob : file;
}

export async function uploadImage(file: File, endpoint = "/api/admin/upload"): Promise<string> {
  const blob = await prepare(file);
  const form = new FormData();
  const name = blob === file ? file.name : file.name.replace(/\.[^.]+$/, "") + ".webp";
  form.append("file", new File([blob], name, { type: blob.type || file.type }));
  const res = await fetch(endpoint, { method: "POST", body: form });
  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !data.url) throw new Error(data.error || "Upload failed.");
  return data.url;
}

export function ImageDrop({
  value,
  onChange,
  category,
  library = [],
  className = "aspect-square",
  compact = false,
  label = "Image",
  maxFiles = 1,
  onMany,
  endpoint,
}: {
  value: string;
  onChange: (url: string) => void;
  category: string;
  library?: string[];
  className?: string;
  compact?: boolean;
  label?: string;
  /** More than 1 (with onMany) lets an empty box take several photos at once from the gallery */
  maxFiles?: number;
  /** Called once with every uploaded photo when several are picked */
  onMany?: (urls: string[]) => void;
  /** Where photos are uploaded (default: the admin upload) */
  endpoint?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [picking, setPicking] = useState(false);
  const many = !value && maxFiles > 1 && !!onMany;

  const handle = async (list?: FileList | File[] | null) => {
    const all = [...(list ?? [])];
    if (!all.length) return;
    const images = all.filter((f) => f.type.startsWith("image/"));
    if (!images.length) return setError(all.length > 1 ? "Those files aren't images." : "That file isn't an image.");
    const take = many ? images.slice(0, maxFiles) : images.slice(0, 1);
    const notes = [
      images.length < all.length ? `${all.length - images.length} file(s) skipped (not images).` : "",
      many && images.length > maxFiles ? `Only ${maxFiles} more photo${maxFiles === 1 ? "" : "s"} fit, so the rest were skipped.` : "",
    ].filter(Boolean);
    setError("");
    setBusy(true);
    const urls: string[] = [];
    const failed: string[] = [];
    try {
      // one at a time, so a slow connection doesn't time out and the order stays as picked
      for (let i = 0; i < take.length; i++) {
        if (take.length > 1) setProgress(`${i + 1}/${take.length}`);
        try {
          urls.push(await uploadImage(take[i], endpoint));
        } catch (e) {
          failed.push(`${take[i].name}: ${e instanceof Error ? e.message : "upload failed"}`);
        }
      }
      if (urls.length) {
        if (many && onMany) onMany(urls);
        else onChange(urls[0]);
      }
      setError([...notes, ...failed].join(" "));
    } finally {
      setBusy(false);
      setProgress("");
    }
  };

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          handle(e.dataTransfer.files);
        }}
        className={`group relative overflow-hidden rounded-lg border-2 border-dashed transition ${
          over ? "border-aura-terracotta bg-aura-peach/40" : value ? "border-transparent" : "border-black/15 bg-aura-canvas"
        } ${className}`}
      >
        {value ? (
          <SmartImage src={value} alt={label} category={category} className="h-full w-full" />
        ) : (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="flex h-full w-full flex-col items-center justify-center gap-1 p-3 text-center text-aura-muted hover:text-aura-emerald"
          >
            <ImagePlus className={compact ? "h-5 w-5" : "h-7 w-7"} />
            {compact && many && <span className="text-[10px] font-semibold leading-tight">Add photos</span>}
            {!compact && (
              <>
                <span className="text-sm font-semibold">{many ? "Drop photos or click" : "Drop an image or click"}</span>
                <span className="text-xs">{many ? "Select several at once · " : ""}JPG, PNG, WebP · big photos are resized</span>
              </>
            )}
          </button>
        )}
        {busy && (
          <div className="absolute inset-0 grid place-items-center bg-white/70">
            <div className="flex flex-col items-center gap-1">
              <LoaderCircle className="h-6 w-6 animate-spin text-aura-emerald" />
              {progress && <span className="text-[11px] font-semibold text-aura-ink">{progress}</span>}
            </div>
          </div>
        )}
        {value && !busy && compact && (
          // small boxes: two round icon buttons in the corner, always visible
          <div className="absolute right-1 top-1 flex gap-1">
            <button
              type="button"
              onClick={() => input.current?.click()}
              aria-label={`Replace ${label}`}
              title="Replace photo"
              className="grid h-6 w-6 place-items-center rounded-full bg-white/95 text-aura-ink shadow ring-1 ring-black/10 hover:bg-white hover:text-aura-emerald"
            >
              <ImagePlus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onChange("")}
              aria-label={`Remove ${label}`}
              title="Remove photo"
              className="grid h-6 w-6 place-items-center rounded-full bg-white/95 text-red-600 shadow ring-1 ring-black/10 hover:bg-white"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        {value && !busy && !compact && (
          <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1 bg-gradient-to-t from-black/50 to-transparent p-2 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
            <button
              type="button"
              onClick={() => input.current?.click()}
              className="rounded-md bg-white/95 px-2.5 py-1 text-xs font-semibold text-aura-ink hover:bg-white"
            >
              Replace
            </button>
            <button
              type="button"
              onClick={() => onChange("")}
              aria-label="Remove image"
              className="rounded-md bg-white/95 px-2 py-1 text-red-600 hover:bg-white"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          multiple={many}
          className="hidden"
          onChange={(e) => {
            handle(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      {!compact && library.length > 0 && (
        <button type="button" onClick={() => setPicking(true)} className="mt-1.5 text-xs font-semibold text-aura-emerald hover:underline">
          Choose from images already used
        </button>
      )}
      {error && <p className="mt-1 text-xs font-medium text-red-600">{error}</p>}
      {picking && (
        <Modal title="Choose an image" onClose={() => setPicking(false)} wide>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {library.map((src) => (
              <button
                key={src}
                type="button"
                onClick={() => {
                  onChange(src);
                  setPicking(false);
                }}
                className={`overflow-hidden rounded-lg border-2 transition hover:border-aura-terracotta ${src === value ? "border-aura-emerald" : "border-transparent"}`}
              >
                <SmartImage src={src} alt="" category={category} className="aspect-square w-full" />
              </button>
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}
