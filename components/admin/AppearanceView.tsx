"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Globe, ImagePlus, LoaderCircle, RotateCcw, ShoppingBag, Search, Trash2, TriangleAlert } from "lucide-react";
import Logo, { logoFor } from "@/components/Logo";
import { useAdmin } from "@/components/admin/AdminContext";
import { Button, Toggle, uploadImage } from "@/components/admin/ui";
import {
  DEFAULT_APPEARANCE,
  DEFAULT_COLORS,
  TEXT_LIMITS,
  LOGO_HEIGHT,
  THEME_FIELDS,
  THEME_PRESETS,
  contrast,
  isHex,
  type Appearance,
  type ThemeColors,
} from "@/data/theme";

const sameColors = (a: ThemeColors, b: ThemeColors) => (Object.keys(a) as (keyof ThemeColors)[]).every((k) => a[k] === b[k]);

/** Why a colour might be hard to read, or "" when it's fine */
function warning(key: keyof ThemeColors, c: ThemeColors) {
  const v = c[key];
  if (key === "header" || key === "topbar" || key === "footer")
    return contrast(v, "#ffffff") < 3 ? "Too light — the white text on it will be hard to read." : "";
  if (key === "background") return contrast(c.text, v) < 4.5 ? "Text may be hard to read on this background." : "";
  if (key === "primary" || key === "offer") return contrast(v, "#ffffff") < 3 ? "Too light — white button text will be hard to read." : "";
  return contrast(v, "#ffffff") < 3 ? "Too light to read on white cards." : "";
}

export default function AppearanceView() {
  const { content, update, notify } = useAdmin();
  const a = content.appearance;
  const set = (patch: Partial<Appearance>) => update((d) => Object.assign(d.appearance, patch));
  const setColor = (key: keyof ThemeColors, value: string) => update((d) => void (d.appearance.colors[key] = value.toLowerCase()));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-aura-ink">Appearance</h1>
        <p className="text-sm text-aura-muted">
          Site name, browser tab, colours and logos. Changes save automatically and show on the shop when you refresh it.
        </p>
      </div>

      <Preview a={a} />

      <SiteIdentity a={a} set={set} />

      {/* Presets */}
      <section className="rounded-lg border border-black/5 bg-white p-5">
        <h2 className="font-bold text-aura-ink">Ready-made themes</h2>
        <p className="mb-4 text-sm text-aura-muted">Start from one of these, then fine-tune the colours below.</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {THEME_PRESETS.map((p) => {
            const on = sameColors(p.colors, a.colors);
            return (
              <button
                key={p.name}
                type="button"
                onClick={() => {
                  update((d) => void (d.appearance.colors = { ...p.colors }));
                  notify(`${p.name} theme applied`);
                }}
                className={`overflow-hidden rounded-lg border text-left transition ${
                  on ? "border-aura-emerald ring-2 ring-aura-emerald/30" : "border-black/10 hover:border-aura-emerald/40"
                }`}
              >
                <div className="flex h-12">
                  {[p.colors.header, p.colors.primary, p.colors.offer, p.colors.footer].map((c, i) => (
                    <span key={i} className="flex-1" style={{ background: c }} />
                  ))}
                </div>
                <span className="flex items-center justify-between gap-1 px-3 py-2 text-sm font-semibold text-aura-ink">
                  {p.name} {on && <Check className="h-4 w-4 shrink-0 text-aura-emerald" />}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Colours */}
      <section className="rounded-lg border border-black/5 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-bold text-aura-ink">Theme colours</h2>
            <p className="text-sm text-aura-muted">Click a swatch to pick a colour, or type a hex code like #5b2bd0.</p>
          </div>
          <Button
            variant="outline"
            disabled={sameColors(a.colors, DEFAULT_COLORS)}
            onClick={() => {
              update((d) => void (d.appearance.colors = { ...DEFAULT_COLORS }));
              notify("Colours reset to the default theme");
            }}
          >
            <RotateCcw className="h-4 w-4" /> Reset colours
          </Button>
        </div>
        <div className="grid gap-x-6 gap-y-4 md:grid-cols-2">
          {THEME_FIELDS.map((f) => (
            <ColorRow key={f.key} label={f.label} hint={f.hint} value={a.colors[f.key]} warn={warning(f.key, a.colors)} onChange={(v) => setColor(f.key, v)} />
          ))}
        </div>
        <p className="mt-4 text-xs text-aura-muted">
          Banner and category tile colours are chosen on each banner and category. Lighter and darker shades (hover states, grey text, borders) are worked out
          automatically.
        </p>
      </section>

      {/* Logos */}
      <section className="rounded-lg border border-black/5 bg-white p-5">
        <h2 className="font-bold text-aura-ink">Logos</h2>
        <p className="mb-4 text-sm text-aura-muted">
          Use a PNG or WebP with a transparent background. Without an upload, the built-in logo is shown.
        </p>
        <div className="grid gap-5 lg:grid-cols-2">
          <LogoField
            title="Header logo"
            hint="Shown in the header, mobile menu, admin and sign-in page. Sits on your header colour."
            value={a.headerLogo}
            ground={a.colors.header}
            height={a.headerLogoHeight}
            name={a.logoText}
            onChange={(v) => set({ headerLogo: v })}
            onHeight={(v) => set({ headerLogoHeight: v })}
          />
          <LogoField
            title="Footer logo"
            hint={a.headerLogo ? "Leave empty to reuse the header logo. A white version usually looks best here." : "Leave empty to reuse the header logo."}
            value={a.footerLogo}
            fallback={a.headerLogo}
            ground={a.colors.footer}
            height={a.footerLogoHeight}
            name={a.logoText}
            onChange={(v) => set({ footerLogo: v })}
            onHeight={(v) => set({ footerLogoHeight: v })}
          />
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-aura-canvas px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-aura-ink">Show “{a.logoText}” as text next to the logo</p>
            <p className="text-xs text-aura-muted">Turn on if your logo image is only an icon, without the name.</p>
          </div>
          <Toggle label="Show store name" checked={a.showName} onChange={(v) => set({ showName: v })} onLabel="On" offLabel="Off" />
        </div>
        {(a.headerLogo || a.footerLogo || a.headerLogoHeight !== DEFAULT_APPEARANCE.headerLogoHeight || a.footerLogoHeight !== DEFAULT_APPEARANCE.footerLogoHeight) && (
          <button
            type="button"
            onClick={() => set({ headerLogo: "", footerLogo: "", headerLogoHeight: DEFAULT_APPEARANCE.headerLogoHeight, footerLogoHeight: DEFAULT_APPEARANCE.footerLogoHeight, showName: false })}
            className="mt-3 text-sm font-semibold text-aura-emerald hover:underline"
          >
            Go back to the built-in logo
          </button>
        )}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */

/** Turns any picture into a square 64×64 PNG for the browser tab (keeps transparency) */
async function toFavicon(file: File): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, fail) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => fail(new Error("That file couldn't be read as an image."));
      i.src = url;
    });
    const size = 64;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    const w = img.naturalWidth || size;
    const h = img.naturalHeight || size;
    const k = size / Math.max(w, h);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, (size - w * k) / 2, (size - h * k) / 2, w * k, h * k);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
    if (!blob) throw new Error("Couldn't prepare the icon.");
    return new File([blob], "favicon.png", { type: "image/png" });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function TextField({
  label,
  hint,
  value,
  max,
  multiline,
  placeholder,
  onChange,
}: {
  label: string;
  hint: string;
  value: string;
  max: number;
  multiline?: boolean;
  placeholder?: string;
  onChange: (v: string) => void;
}) {
  const cls = "w-full rounded-lg border border-black/15 bg-white px-3 py-2.5 text-sm text-aura-ink outline-none focus:border-aura-emerald";
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-aura-ink">{label}</span>
        <span className={`text-[11px] ${value.length >= max ? "font-semibold text-red-600" : "text-aura-muted"}`}>
          {value.length}/{max}
        </span>
      </span>
      {multiline ? (
        <textarea className={`${cls} mt-1 min-h-[76px] resize-y`} value={value} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input className={`${cls} mt-1 h-11`} value={value} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
      <span className="mt-1 block text-xs text-aura-muted">{hint}</span>
    </label>
  );
}

/** Site title, description, header text and browser-tab icon */
function SiteIdentity({ a, set }: { a: Appearance; set: (patch: Partial<Appearance>) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const d = DEFAULT_APPEARANCE;

  const upload = async (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Choose an image file (PNG, JPG, WebP, SVG or ICO).");
    setError("");
    setBusy(true);
    try {
      set({ favicon: await uploadImage(await toFavicon(file)) });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  };

  const changed =
    a.logoText !== d.logoText || a.logoTagline !== d.logoTagline || a.siteTitle !== d.siteTitle || a.siteDescription !== d.siteDescription || !!a.favicon;

  return (
    <section className="rounded-lg border border-black/5 bg-white p-5">
      <h2 className="font-bold text-aura-ink">Site identity</h2>
      <p className="mb-4 text-sm text-aura-muted">The name beside your logo, the browser tab title and icon, and the text Google shows.</p>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Name next to the logo"
              hint="Shown in the header, footer, emails and policy pages."
              value={a.logoText}
              max={TEXT_LIMITS.logoText}
              placeholder={d.logoText}
              onChange={(v) => set({ logoText: v })}
            />
            <TextField
              label="Line under the name"
              hint="Small text in the header. Leave empty to hide it."
              value={a.logoTagline}
              max={TEXT_LIMITS.logoTagline}
              placeholder={d.logoTagline}
              onChange={(v) => set({ logoTagline: v })}
            />
          </div>
          <TextField
            label="Site title"
            hint={`Shown on the browser tab and in Google results for the home page. Other pages show their own name first, e.g. “My Bag · ${a.logoText}”.`}
            value={a.siteTitle}
            max={TEXT_LIMITS.siteTitle}
            placeholder={d.siteTitle}
            onChange={(v) => set({ siteTitle: v })}
          />
          <TextField
            label="Site description"
            hint="One or two sentences for Google results and links shared on WhatsApp or Facebook."
            value={a.siteDescription}
            max={TEXT_LIMITS.siteDescription}
            multiline
            onChange={(v) => set({ siteDescription: v })}
          />
          {changed && (
            <button
              type="button"
              onClick={() => set({ logoText: d.logoText, logoTagline: d.logoTagline, siteTitle: d.siteTitle, siteDescription: d.siteDescription, favicon: "" })}
              className="text-sm font-semibold text-aura-emerald hover:underline"
            >
              Reset these to the original text and icon
            </button>
          )}
        </div>

        <div>
          <p className="text-sm font-semibold text-aura-ink">Browser tab icon (favicon)</p>
          <p className="mb-3 text-xs text-aura-muted">A square picture works best: your logo mark on its own. It&apos;s resized to 64 × 64 for you.</p>
          {/* how it looks on a browser tab */}
          <div className="rounded-t-lg bg-[#dee1e6] px-2 pt-2">
            <div className="flex max-w-[260px] items-center gap-2 rounded-t-lg bg-white px-3 py-2">
              {a.favicon ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={a.favicon} alt="" className="h-4 w-4 shrink-0 object-contain" />
              ) : (
                <Globe className="h-4 w-4 shrink-0 text-gray-500" />
              )}
              <span className="truncate text-xs text-gray-800">{a.siteTitle || d.siteTitle}</span>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-b-lg border border-t-0 border-black/10 p-3">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-lg border border-black/10 bg-aura-canvas">
              {busy ? (
                <LoaderCircle className="h-5 w-5 animate-spin text-aura-muted" />
              ) : a.favicon ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={a.favicon} alt="Current favicon" className="h-10 w-10 object-contain" />
              ) : (
                <Globe className="h-6 w-6 text-aura-muted" />
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => input.current?.click()} disabled={busy}>
                <ImagePlus className="h-4 w-4" /> {a.favicon ? "Change" : "Upload icon"}
              </Button>
              {a.favicon && (
                <Button variant="danger" onClick={() => set({ favicon: "" })}>
                  <Trash2 className="h-4 w-4" /> Remove
                </Button>
              )}
            </div>
            <input
              ref={input}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon,image/vnd.microsoft.icon,image/gif,image/avif"
              className="hidden"
              onChange={(e) => {
                upload(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
          {error && <p className="mt-2 text-xs font-medium text-red-600">{error}</p>}
          <p className="mt-2 text-xs text-aura-muted">Browsers keep the old icon for a while. Refresh with Ctrl+F5 to see a new one.</p>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function ColorRow({ label, hint, value, warn, onChange }: { label: string; hint: string; value: string; warn: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const id = `c-${label.replace(/\W+/g, "-").toLowerCase()}`;

  return (
    <div className="flex items-start gap-3">
      <label className="relative mt-0.5 h-11 w-11 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-black/10 shadow-inner" style={{ background: value }}>
        <span className="sr-only">Pick {label} colour</span>
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      </label>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={id} className="text-sm font-semibold text-aura-ink">
            {label}
          </label>
          <input
            id={id}
            value={text}
            spellCheck={false}
            maxLength={7}
            onChange={(e) => {
              let v = e.target.value.trim();
              if (v && !v.startsWith("#")) v = "#" + v;
              setText(v);
              if (isHex(v)) onChange(v);
            }}
            onFocus={(e) => e.target.select()}
            onBlur={() => setText(value)}
            className={`h-8 w-24 rounded-md border bg-white px-2 font-mono text-sm uppercase text-aura-ink outline-none focus:border-aura-emerald ${
              isHex(text) ? "border-black/10" : "border-red-400"
            }`}
          />
        </div>
        <p className="text-xs text-aura-muted">{hint}</p>
        {warn && (
          <p className="mt-1 flex items-center gap-1 text-xs font-medium text-amber-700">
            <TriangleAlert className="h-3.5 w-3.5 shrink-0" /> {warn}
          </p>
        )}
      </div>
    </div>
  );
}

function LogoField({
  title,
  hint,
  value,
  fallback = "",
  ground,
  height,
  onChange,
  onHeight,
  name,
}: {
  name: string;
  title: string;
  hint: string;
  value: string;
  fallback?: string;
  ground: string;
  height: number;
  onChange: (url: string) => void;
  onHeight: (h: number) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const shown = value || fallback;

  const handle = async (file?: File | null) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|gif|avif)$/.test(file.type)) return setError("Use a PNG, JPG, WebP, GIF or AVIF image.");
    setError("");
    setBusy(true);
    try {
      onChange(await uploadImage(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-lg border border-black/10 p-4">
      <p className="font-semibold text-aura-ink">{title}</p>
      <p className="mb-3 text-xs text-aura-muted">{hint}</p>
      <div
        className="relative flex h-24 items-center justify-center rounded-lg px-4 text-white"
        style={{ background: ground }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handle(e.dataTransfer.files?.[0]);
        }}
      >
        <div className="pointer-events-none">
          <Logo src={shown} height={height} showTagline={false} name={name} />
        </div>
        {!value && fallback && <span className="absolute right-2 top-2 rounded bg-black/30 px-1.5 py-0.5 text-[10px] font-semibold">Same as header</span>}
        {busy && (
          <div className="absolute inset-0 grid place-items-center rounded-lg bg-black/40">
            <LoaderCircle className="h-6 w-6 animate-spin" />
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={() => input.current?.click()} disabled={busy}>
          <ImagePlus className="h-4 w-4" /> {value ? "Replace" : "Upload logo"}
        </Button>
        {value && (
          <Button variant="danger" onClick={() => onChange("")}>
            <Trash2 className="h-4 w-4" /> Remove
          </Button>
        )}
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
          className="hidden"
          onChange={(e) => {
            handle(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
      {error && <p className="mt-2 text-xs font-medium text-red-600">{error}</p>}
      <label className={`mt-3 block ${shown ? "" : "opacity-50"}`}>
        <span className="flex justify-between text-sm font-semibold text-aura-ink">
          Logo height <span className="font-normal text-aura-muted">{height}px</span>
        </span>
        <input
          type="range"
          min={LOGO_HEIGHT.min}
          max={LOGO_HEIGHT.max}
          value={height}
          disabled={!shown}
          onChange={(e) => onHeight(Number(e.target.value))}
          className="mt-1 w-full accent-[var(--color-aura-emerald)]"
        />
      </label>
    </div>
  );
}

/* ------------------------------------------------------------------ */

/** A small mock of the shop using the current (unsaved-to-shop) colours */
function Preview({ a }: { a: Appearance }) {
  const c = a.colors;
  return (
    <section className="overflow-hidden rounded-lg border border-black/5 bg-white">
      <p className="border-b border-black/5 px-5 py-3 text-sm font-bold text-aura-ink">Preview</p>
      <div className="pointer-events-none select-none" aria-hidden>
        <div className="px-4 py-1.5 text-center text-[11px] font-medium text-white/90" style={{ background: c.topbar }}>
          Free delivery on orders above ₹499
        </div>
        <div className="flex items-center gap-3 px-4 py-3 text-white" style={{ background: c.header }}>
          <Logo {...logoFor(a, "header")} height={Math.min(a.headerLogoHeight, 44)} />
          <div className="hidden h-9 flex-1 items-center gap-2 rounded-lg bg-white px-3 text-xs text-gray-400 sm:flex">
            <Search className="h-4 w-4" /> Search products
          </div>
          <span className="relative ml-auto rounded-full bg-white/10 p-2 sm:ml-0">
            <ShoppingBag className="h-5 w-5" />
            <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] font-bold" style={{ background: c.offer }}>
              2
            </span>
          </span>
        </div>
        <div className="grid gap-3 p-4 sm:grid-cols-[1fr_1fr_1.3fr]" style={{ background: c.background }}>
          {[
            ["Rose Glow Serum", 599, 899],
            ["Cotton Tote Bag", 449, 699],
          ].map(([name, price, mrp]) => (
            <div key={name as string} className="rounded-lg bg-white p-3 shadow-sm">
              <div className="relative mb-2 h-16 rounded-md bg-black/[0.04]">
                <span className="absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold text-white" style={{ background: c.offer }}>
                  {Math.round((1 - (price as number) / (mrp as number)) * 100)}% OFF
                </span>
              </div>
              <p className="text-xs font-semibold" style={{ color: c.text }}>
                {name}
              </p>
              <p className="mt-0.5 text-sm font-bold" style={{ color: c.price }}>
                ₹{price} <span className="text-[11px] font-normal text-gray-400 line-through">₹{mrp}</span>
              </p>
              <span className="mt-2 block rounded-md py-1.5 text-center text-xs font-semibold text-white" style={{ background: c.primary }}>
                Add to bag
              </span>
            </div>
          ))}
          <div className="flex flex-col justify-center gap-2 rounded-lg bg-white p-4 shadow-sm">
            <p className="text-base font-bold" style={{ color: c.text }}>
              Your bag
            </p>
            <p className="text-xs" style={{ color: c.text, opacity: 0.6 }}>
              2 items · free delivery
            </p>
            <span className="rounded-md py-2 text-center text-xs font-bold text-white" style={{ background: c.offer }}>
              Place order
            </span>
            <span className="text-center text-xs font-semibold" style={{ color: c.primary }}>
              Apply a coupon
            </span>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 px-4 py-4 text-white/70" style={{ background: c.footer }}>
          <span className="text-white">
            <Logo {...logoFor(a, "footer")} showTagline={false} />
          </span>
          <span className="hidden text-xs sm:block">© {a.logoText}</span>
        </div>
      </div>
    </section>
  );
}
