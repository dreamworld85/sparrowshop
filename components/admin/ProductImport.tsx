"use client";

import { useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CircleCheck, Download, FileUp, LoaderCircle, Plus, TriangleAlert, X } from "lucide-react";
import { uniqueId, useAdmin } from "@/components/admin/AdminContext";
import { Button, CategoryOptions, Modal, inputCls } from "@/components/admin/ui";
import PriceEdit from "@/components/admin/PriceEdit";
import { SKU_PREFIX, TINTS, categoryLabel, lastSkuNumber, categoryPath, formatPrice, normalizeContent, slugify, type Category, type Inventory, type Product } from "@/data/products";
import {
  SINGLE_FIELDS,
  TEMPLATE_CSV,
  autoMap,
  buildImport,
  categoryValues,
  decodeFile,
  guessCategory,
  guessCategoryFromTitle,
  lastSegment,
  readSheet,
  type Mapping,
  type MultiField,
  type Sheet,
  type SingleField,
} from "@/data/import";

type Step = "file" | "columns" | "review" | "running" | "done";
const PLATFORMS = ["Amazon", "Flipkart", "Meesho", "Shopify", "WooCommerce", "Excel / Google Sheets (CSV)"];
const NEW = "new:";

export default function ProductImport({ onClose }: { onClose: () => void }) {
  const { content, update, setStock, notify } = useAdmin();
  const [step, setStep] = useState<Step>("file");
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [map, setMap] = useState<Mapping | null>(null);
  const [catMap, setCatMap] = useState<Record<string, string>>({});
  const [fallbackCat, setFallbackCat] = useState(content.categories[0]?.id ?? "");
  const [status, setStatus] = useState<"live" | "draft">("live");
  const [onMatch, setOnMatch] = useState<"update" | "skip">("update");
  const [defaultStock, setDefaultStock] = useState(0);
  const [keepPrices, setKeepPrices] = useState(true);
  const [guessCats, setGuessCats] = useState(true);
  /** Prices typed in the review step, by product id */
  const [priceEdits, setPriceEdits] = useState<Record<string, { price: number; mrp: number }>>({});
  const [copyImages, setCopyImages] = useState(true);
  const [progress, setProgress] = useState({ done: 0, total: 0, failed: 0 });
  const [summary, setSummary] = useState({ added: 0, updated: 0, categories: 0, photos: 0, photoFails: 0 });
  const input = useRef<HTMLInputElement>(null);

  /* ---------- file ---------- */
  const open = async (f?: File | null) => {
    if (!f) return;
    setError("");
    if (/\.(xlsx|xlsm|xls|numbers)$/i.test(f.name))
      return setError("This is an Excel file. Open it in Excel or Google Sheets and use File → Save as / Download → CSV, then choose that file here.");
    if (f.size > 25 * 1024 * 1024) return setError("That file is over 25 MB. Split it into smaller files.");
    const s = readSheet(decodeFile(await f.arrayBuffer()));
    if (!s.headers.length || !s.rows.length) return setError("Couldn't find any products in that file. Is it a CSV, TSV or TXT export?");
    const m = autoMap(s.headers);
    setFileName(f.name);
    setSheet(s);
    setMap(m);
    setCatMap(
      Object.fromEntries(categoryValues(s, m).map((raw) => [raw, guessCategory(raw, content.categories) || NEW + lastSegment(raw).slice(0, 40)]))
    );
    setStep("columns");
  };

  const template = () => {
    const url = URL.createObjectURL(new Blob([TEMPLATE_CSV], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: "aura-products-template.csv" }).click();
    URL.revokeObjectURL(url);
  };

  /* ---------- categories ---------- */
  const rawCats = useMemo(() => (sheet && map ? categoryValues(sheet, map) : []), [sheet, map]);
  // when the category column changes, guess again
  const setCategoryColumn = (col: number | undefined) => {
    if (!sheet || !map) return;
    const m = { ...map, single: { ...map.single, category: col } };
    setMap(m);
    setCatMap(Object.fromEntries(categoryValues(sheet, m).map((raw) => [raw, guessCategory(raw, content.categories) || NEW + lastSegment(raw).slice(0, 40)])));
  };
  // planned ids for categories that will be created
  const newCats = useMemo(() => {
    const taken = content.categories.map((c) => c.id);
    const out = new Map<string, Category>();
    const mains = content.categories.filter((c) => !c.parent);
    for (const [raw, v] of Object.entries(catMap)) {
      if (!v.startsWith(NEW) || out.has(v)) continue;
      const label = v.slice(NEW.length).trim() || "New category";
      const id = uniqueId(slugify(label), [...taken, ...[...out.values()].map((c) => c.id)]);
      // "Home & Kitchen > Mugs": put the new category under a matching main category
      const parent = raw
        .split(/\s*(?:>|\/|\\|»|\|)\s*/)
        .slice(0, -1)
        .reverse()
        .map((seg) => guessCategory(seg, mains))
        .find(Boolean);
      out.set(v, {
        id,
        label: label[0].toUpperCase() + label.slice(1),
        image: "",
        tint: TINTS[(content.categories.length + out.size) % TINTS.length].cls,
        ...(parent ? { parent } : {}),
      });
    }
    return out;
  }, [catMap, content.categories]);
  const categoryFor = (raw: string) => {
    const v = raw ? catMap[raw] : "";
    if (!v) return fallbackCat;
    return v.startsWith(NEW) ? newCats.get(v)?.id ?? fallbackCat : v;
  };
  const allCats = [...content.categories, ...newCats.values()];

  /* ---------- build ---------- */
  const result = useMemo(() => {
    if (!sheet || !map || map.single.title === undefined) return null;
    const r = buildImport(sheet, map, {
      existing: content.products,
      categoryFor,
      guessFromTitle: guessCats ? (title) => guessCategoryFromTitle(title, content.categories) : undefined,
      status,
      onMatch,
      defaultStock,
      keepPrices,
    });
    // fill in every variant combination exactly as the store will save it
    for (const it of r.items) it.product = normalizeContent({ products: [it.product] }).products[0];
    return r;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet, map, catMap, fallbackCat, status, onMatch, defaultStock, keepPrices, guessCats, content.products, content.categories, newCats]);

  const todo = result?.items.filter((i) => !i.skipped) ?? [];
  const adds = todo.filter((i) => !i.updates).length;
  const updates = todo.length - adds;
  const skipped = (result?.items.length ?? 0) - todo.length;
  const variants = todo.reduce((s, i) => s + i.product.variants.length, 0);
  const noStock = todo.filter((i) => i.missingStock && !i.updates).length;
  const usedNewCats = [...newCats.values()].filter((c) => todo.some((i) => i.product.category === c.id));

  /* ---------- run ---------- */
  const run = async () => {
    if (!todo.length) return;
    setStep("running");
    const products = todo.map((i) => {
      const p = structuredClone(i.product);
      const e = priceEdits[p.id];
      if (e && !p.variants.length) Object.assign(p, e);
      return p;
    });
    const stock: Inventory = Object.assign({}, ...todo.map((i) => i.stock));

    let photos = 0;
    let photoFails = 0;
    if (copyImages) {
      const isRemote = (u?: string) => !!u && /^https?:\/\//i.test(u);
      const urls = [...new Set(products.flatMap((p) => [p.image, ...p.gallery, ...p.variants.map((v) => v.image)]).filter(isRemote))] as string[];
      const local = new Map<string, string>();
      setProgress({ done: 0, total: urls.length, failed: 0 });
      let next = 0;
      const worker = async () => {
        while (next < urls.length) {
          const u = urls[next++];
          try {
            const res = await fetch("/api/admin/import-image", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: u }) });
            const d = (await res.json().catch(() => ({}))) as { url?: string };
            if (res.ok && d.url) {
              local.set(u, d.url);
              photos++;
            } else photoFails++;
          } catch {
            photoFails++;
          }
          setProgress({ done: photos + photoFails, total: urls.length, failed: photoFails });
        }
      };
      await Promise.all(Array.from({ length: Math.min(4, urls.length) }, worker));
      const swap = (u?: string) => (u ? local.get(u) ?? u : u);
      for (const p of products) {
        p.image = swap(p.image) ?? "";
        p.gallery = p.gallery.map((g) => swap(g) ?? g);
        p.variants = p.variants.map((v) => ({ ...v, image: swap(v.image) }));
      }
    }

    update((d) => {
      for (const c of usedNewCats) {
        if (d.categories.some((x) => x.id === c.id)) continue;
        // keep subcategories right after their main category
        const at = c.parent ? d.categories.reduce((last, x, i) => (x.id === c.parent || x.parent === c.parent ? i : last), -1) : -1;
        if (at >= 0) d.categories.splice(at + 1, 0, c);
        else d.categories.push(c);
      }
      let skuNo = lastSkuNumber(d.products);
      for (const p of products) {
        const i = d.products.findIndex((x) => x.id === p.id);
        // new products without a SKU in the file get the next GSKL number
        if (i < 0 && !p.sku) p.sku = `${SKU_PREFIX}${++skuNo}`;
        if (i >= 0) d.products[i] = p;
        else d.products.push(p);
      }
    });
    if (Object.keys(stock).length) setStock(stock);
    setSummary({ added: adds, updated: updates, categories: usedNewCats.length, photos, photoFails });
    notify(`Imported ${adds} new and ${updates} updated product${adds + updates === 1 ? "" : "s"}`);
    setStep("done");
  };

  /* ---------- UI ---------- */
  const title = { file: "Import products", columns: "Match the columns", review: "Check and import", running: "Importing…", done: "Import finished" }[step];

  const footer =
    step === "columns" ? (
      <>
        <Button variant="outline" onClick={() => setStep("file")}>
          <ArrowLeft className="h-4 w-4" /> Another file
        </Button>
        <Button onClick={() => setStep("review")} disabled={!result || map?.single.title === undefined || (map?.single.price === undefined && map?.single.mrp === undefined)}>
          Next <ArrowRight className="h-4 w-4" />
        </Button>
      </>
    ) : step === "review" ? (
      <>
        <Button variant="outline" onClick={() => setStep("columns")}>
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>
        <Button variant="accent" onClick={run} disabled={!todo.length}>
          Import {todo.length} product{todo.length === 1 ? "" : "s"}
        </Button>
      </>
    ) : step === "done" ? (
      <Button onClick={onClose}>View products</Button>
    ) : undefined;

  return (
    <Modal title={title} onClose={step === "running" ? () => undefined : onClose} wide footer={footer}>
      {step === "file" && (
        <div className="space-y-5">
          <p className="text-sm leading-6 text-aura-ink/80">
            Upload the product file you exported from another platform. Products, prices, MRP, stock, photos, descriptions and variants (colour, size…)
            are read automatically, and you can check everything before it&rsquo;s added.
          </p>
          <div className="flex flex-wrap gap-2">
            {PLATFORMS.map((p) => (
              <span key={p} className="rounded-full bg-aura-canvas px-3 py-1 text-xs font-semibold text-aura-ink/80">
                {p}
              </span>
            ))}
          </div>
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              open(e.dataTransfer.files?.[0]);
            }}
            className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-black/15 bg-aura-canvas px-4 py-10 text-center"
          >
            <FileUp className="h-8 w-8 text-aura-emerald" />
            <p className="font-semibold text-aura-ink">Drop your file here</p>
            <p className="text-xs text-aura-muted">CSV, TSV or TXT · up to 25 MB</p>
            <Button className="mt-2" onClick={() => input.current?.click()}>
              Choose file
            </Button>
            <input
              ref={input}
              type="file"
              accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain,.xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                open(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
          {error && (
            <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" /> {error}
            </p>
          )}
          <details className="rounded-lg border border-aura-line px-4 py-3 text-sm text-aura-ink/80">
            <summary className="cursor-pointer font-semibold text-aura-ink">Where do I get this file?</summary>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 leading-6">
              <li>
                <b>Amazon Seller Central:</b> Catalogue → Add products via upload → Download an inventory file, or Reports → Inventory → All Listings
                Report. Both .txt and .csv work.
              </li>
              <li>
                <b>Flipkart Seller Hub:</b> Listings → My listings → Download listings (open in Excel, save as CSV).
              </li>
              <li>
                <b>Meesho Supplier Panel:</b> Catalog → Download catalogs / inventory (save as CSV).
              </li>
              <li>
                <b>Shopify:</b> Products → Export → CSV for Excel or plain CSV.
              </li>
              <li>
                <b>WooCommerce:</b> Products → Export.
              </li>
            </ul>
            <button type="button" onClick={template} className="mt-3 inline-flex items-center gap-1.5 font-semibold text-aura-emerald hover:underline">
              <Download className="h-4 w-4" /> Or start from our template
            </button>
          </details>
        </div>
      )}

      {step === "columns" && sheet && map && (
        <ColumnsStep
          sheet={sheet}
          map={map}
          setMap={setMap}
          fileName={fileName}
          rawCats={rawCats}
          catMap={catMap}
          setCatMap={setCatMap}
          setCategoryColumn={setCategoryColumn}
          categories={content.categories}
          fallbackCat={fallbackCat}
          guessCats={guessCats}
          setGuessCats={setGuessCats}
          setFallbackCat={setFallbackCat}
        />
      )}

      {step === "review" && result && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat n={adds} label="new products" tone="text-aura-emerald" />
            <Stat n={updates} label="updates" tone="text-aura-terracotta" />
            <Stat n={variants} label="variants" />
            <Stat n={result.issues.length + skipped} label="skipped rows" tone={result.issues.length + skipped ? "text-amber-700" : undefined} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Choice
              label="New products go"
              value={status}
              onChange={(v) => setStatus(v as "live" | "draft")}
              options={[
                ["live", "Live on the shop"],
                ["draft", "Draft (review first)"],
              ]}
            />
            <Choice
              label="Products that already exist (same SKU or name)"
              value={onMatch}
              onChange={(v) => setOnMatch(v as "update" | "skip")}
              options={[
                ["update", "Update them"],
                ["skip", "Leave them"],
              ]}
            />
            {updates > 0 && onMatch === "update" && (
              <Choice
                label={`Prices of the ${updates} product${updates === 1 ? "" : "s"} you already have`}
                value={keepPrices ? "keep" : "file"}
                onChange={(v) => setKeepPrices(v === "keep")}
                options={[
                  ["keep", "Keep my prices"],
                  ["file", "Use the file's prices"],
                ]}
              />
            )}
            <Choice
              label="Photos"
              value={copyImages ? "copy" : "link"}
              onChange={(v) => setCopyImages(v === "copy")}
              options={[
                ["copy", "Copy into my store"],
                ["link", "Use the links as they are"],
              ]}
            />
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-aura-ink">Stock when the file has none</span>
              <input className={inputCls} type="number" min={0} value={defaultStock} onChange={(e) => setDefaultStock(Math.max(0, Math.round(Number(e.target.value) || 0)))} />
              <span className="mt-1 block text-xs text-aura-muted">
                {noStock ? `${noStock} new product${noStock === 1 ? " has" : "s have"} empty stock cells` : "Every row has a stock number"}
                {defaultStock === 0 && noStock ? " — they'll show as sold out" : ""}
              </span>
            </label>
          </div>

          {usedNewCats.length > 0 && (
            <p className="rounded-lg bg-aura-canvas px-4 py-3 text-sm text-aura-ink/80">
              New categories that will be added: <b>{usedNewCats.map((c) => (c.parent ? `${categoryLabel(content.categories, c.parent)} › ${c.label}` : c.label)).join(", ")}</b>
            </p>
          )}

          {(result.issues.length > 0 || skipped > 0) && (
            <details className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <summary className="cursor-pointer font-semibold">
                {result.issues.length + skipped} row{result.issues.length + skipped === 1 ? "" : "s"} won&rsquo;t be imported
              </summary>
              <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto">
                {result.issues.map((i, k) => (
                  <li key={k}>
                    Line {i.line}: {i.message}
                  </li>
                ))}
                {result.items
                  .filter((i) => i.skipped)
                  .map((i) => (
                    <li key={i.product.id + i.lines[0]}>
                      Line {i.lines[0]}: “{i.product.title}” already exists — left as it is
                    </li>
                  ))}
              </ul>
            </details>
          )}

          <p className="-mb-2 text-sm text-aura-muted">Change any Price or MRP below before importing — your numbers are saved instead of the file&rsquo;s.</p>
          <div className="overflow-hidden rounded-lg border border-aura-line">
            <ul className="max-h-[40vh] divide-y divide-aura-line overflow-y-auto">
              {todo.slice(0, 300).map((it) => (
                <PreviewRow
                  key={it.product.id}
                  p={priceEdits[it.product.id] && !it.product.variants.length ? { ...it.product, ...priceEdits[it.product.id] } : it.product}
                  updates={!!it.updates}
                  cats={allCats}
                  onPrice={(price, mrp) => setPriceEdits((cur) => ({ ...cur, [it.product.id]: { price, mrp } }))}
                />
              ))}
            </ul>
            {todo.length > 300 && <p className="border-t border-aura-line px-4 py-2 text-xs text-aura-muted">…and {todo.length - 300} more</p>}
          </div>
        </div>
      )}

      {step === "running" && (
        <div className="space-y-4 py-6 text-center">
          <LoaderCircle className="mx-auto h-8 w-8 animate-spin text-aura-emerald" />
          {progress.total > 0 ? (
            <>
              <p className="font-semibold text-aura-ink">
                Copying photos {progress.done} / {progress.total}
              </p>
              <div className="mx-auto h-2 max-w-sm overflow-hidden rounded-full bg-aura-canvas">
                <div className="h-full bg-aura-emerald transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
              </div>
              <p className="text-xs text-aura-muted">Keep this window open. Large files can take a few minutes.</p>
            </>
          ) : (
            <p className="font-semibold text-aura-ink">Saving products…</p>
          )}
        </div>
      )}

      {step === "done" && (
        <div className="space-y-3 py-4 text-center">
          <CircleCheck className="mx-auto h-10 w-10 text-aura-emerald" />
          <p className="text-lg font-bold text-aura-ink">
            {summary.added} added · {summary.updated} updated
          </p>
          <p className="text-sm text-aura-muted">
            {summary.categories > 0 && `${summary.categories} new categor${summary.categories === 1 ? "y" : "ies"} created. `}
            {summary.photos > 0 && `${summary.photos} photos copied. `}
            {summary.photoFails > 0 && `${summary.photoFails} photos couldn't be downloaded, so their original links are kept. `}
            {status === "draft" && summary.added > 0 && "New products are drafts — switch them to Live when they're ready."}
          </p>
        </div>
      )}
    </Modal>
  );
}

/* ------------------------------------------------------------------ */

function ColumnsStep({
  sheet,
  map,
  setMap,
  fileName,
  rawCats,
  catMap,
  setCatMap,
  setCategoryColumn,
  categories,
  fallbackCat,
  setFallbackCat,
  guessCats,
  setGuessCats,
}: {
  sheet: Sheet;
  map: Mapping;
  setMap: (m: Mapping) => void;
  fileName: string;
  rawCats: string[];
  catMap: Record<string, string>;
  setCatMap: (m: Record<string, string>) => void;
  setCategoryColumn: (col: number | undefined) => void;
  categories: Category[];
  fallbackCat: string;
  setFallbackCat: (v: string) => void;
  guessCats: boolean;
  setGuessCats: (v: boolean) => void;
}) {
  const sample = (col: number) => sheet.rows.find((r) => r[col])?.[col] ?? "";
  const colOptions = sheet.headers.map((h, i) => ({ i, label: h || `Column ${i + 1}` }));
  const setSingle = (k: SingleField, v: string) => {
    if (k === "category") return setCategoryColumn(v === "" ? undefined : Number(v));
    setMap({ ...map, single: { ...map.single, [k]: v === "" ? undefined : Number(v) } });
  };
  const setMulti = (k: MultiField, cols: number[]) => setMap({ ...map, multi: { ...map.multi, [k]: cols } });

  return (
    <div className="space-y-6">
      <p className="rounded-lg bg-aura-canvas px-4 py-3 text-sm text-aura-ink/80">
        <b>{fileName}</b> · looks like a <b>{sheet.platform}</b> file · {sheet.rows.length} rows, {sheet.headers.length} columns. We matched the columns
        below — change any that look wrong.
      </p>

      <section>
        <h3 className="mb-3 font-bold text-aura-ink">Product details</h3>
        <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
          {SINGLE_FIELDS.map((f) => {
            const v = map.single[f.key];
            const missing = (f.key === "title" && v === undefined) || (f.key === "price" && v === undefined && map.single.mrp === undefined);
            return (
              <label key={f.key} className="block min-w-0">
                <span className="mb-1 flex items-baseline justify-between gap-2 text-sm font-semibold text-aura-ink">
                  {f.label}
                  <span className="truncate text-xs font-normal text-aura-muted">{f.hint}</span>
                </span>
                <select className={`${inputCls} ${missing ? "border-red-400" : ""}`} value={v ?? ""} onChange={(e) => setSingle(f.key, e.target.value)}>
                  <option value="">— Not in this file —</option>
                  {colOptions.map((c) => (
                    <option key={c.i} value={c.i}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <span className="mt-1 block truncate text-xs text-aura-muted">{v !== undefined ? `e.g. ${sample(v).slice(0, 80) || "(empty)"}` : missing ? "Required" : " "}</span>
              </label>
            );
          })}
        </div>
      </section>

      <section className="grid gap-5 sm:grid-cols-2">
        {(
          [
            ["highlights", "Highlights / bullet points"],
            ["images", "More photos"],
          ] as [MultiField, string][]
        ).map(([k, label]) => (
          <div key={k}>
            <h3 className="mb-2 text-sm font-semibold text-aura-ink">{label}</h3>
            <div className="flex flex-wrap gap-1.5">
              {map.multi[k].map((c) => (
                <span key={c} className="inline-flex items-center gap-1 rounded-full bg-aura-canvas py-1 pl-3 pr-1 text-xs font-semibold text-aura-ink">
                  {sheet.headers[c]}
                  <button type="button" onClick={() => setMulti(k, map.multi[k].filter((x) => x !== c))} className="rounded-full p-0.5 hover:bg-black/10" aria-label={`Remove ${sheet.headers[c]}`}>
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              <select
                className="h-8 rounded-full border border-dashed border-black/20 bg-white px-2 text-xs text-aura-muted"
                value=""
                onChange={(e) => e.target.value && setMulti(k, [...map.multi[k], Number(e.target.value)])}
                aria-label={`Add a column to ${label}`}
              >
                <option value="">+ Add column</option>
                {colOptions
                  .filter((c) => !map.multi[k].includes(c.i))
                  .map((c) => (
                    <option key={c.i} value={c.i}>
                      {c.label}
                    </option>
                  ))}
              </select>
            </div>
          </div>
        ))}
      </section>

      <section>
        <h3 className="font-bold text-aura-ink">Variants</h3>
        <p className="mb-3 text-xs text-aura-muted">
          Rows with the same parent SKU / group (or the same name) become one product, and these columns become its options — like Colour and Size.
        </p>
        <div className="space-y-2">
          {map.options.map((o, k) => (
            <div key={k} className="flex flex-wrap items-center gap-2">
              {o.nameCol >= 0 ? (
                <span className="flex h-11 w-40 items-center rounded-lg bg-aura-canvas px-3 text-sm text-aura-muted">Name from file</span>
              ) : (
                <input
                  className={`${inputCls} w-40`}
                  value={o.name}
                  placeholder="Option name"
                  aria-label="Option name"
                  onChange={(e) => setMap({ ...map, options: map.options.map((x, j) => (j === k ? { ...x, name: e.target.value } : x)) })}
                />
              )}
              <select
                className={`${inputCls} min-w-0 flex-1`}
                value={o.col}
                aria-label="Option values column"
                onChange={(e) => setMap({ ...map, options: map.options.map((x, j) => (j === k ? { ...x, col: Number(e.target.value) } : x)) })}
              >
                {colOptions.map((c) => (
                  <option key={c.i} value={c.i}>
                    {c.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setMap({ ...map, options: map.options.filter((_, j) => j !== k) })}
                className="rounded-lg p-2.5 text-aura-muted hover:bg-black/5 hover:text-red-600"
                aria-label="Remove option"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
          {map.options.length < 3 && (
            <button
              type="button"
              onClick={() => setMap({ ...map, options: [...map.options, { col: 0, name: map.options.length ? "Size" : "Colour", nameCol: -1 }] })}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-aura-emerald hover:underline"
            >
              <Plus className="h-4 w-4" /> Add option
            </button>
          )}
        </div>
      </section>

      <section>
        <h3 className="font-bold text-aura-ink">Categories</h3>
        {rawCats.length > 0 ? (
          <>
            <p className="mb-3 text-xs text-aura-muted">Choose which of your categories each one goes to, or create it as a new category.</p>
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {rawCats.map((raw) => (
                <div key={raw} className="grid items-center gap-1 sm:grid-cols-[1fr_1fr] sm:gap-3">
                  <span className="truncate text-sm text-aura-ink" title={raw}>
                    {raw}
                  </span>
                  <select className={inputCls} value={catMap[raw] ?? ""} onChange={(e) => setCatMap({ ...catMap, [raw]: e.target.value })} aria-label={`Category for ${raw}`}>
                    <option value={`${NEW}${lastSegment(raw).slice(0, 40)}`}>➕ New category: {lastSegment(raw).slice(0, 40)}</option>
                    <CategoryOptions categories={categories} />
                  </select>
                </div>
              ))}
            </div>
            <label className="mt-3 block text-sm">
              <span className="mb-1 block font-semibold text-aura-ink">Rows with no category go to</span>
              <select className={inputCls} value={fallbackCat} onChange={(e) => setFallbackCat(e.target.value)}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
          </>
        ) : (
          <div className="mt-2 space-y-3 text-sm">
            <label className="flex items-start gap-2.5 rounded-lg bg-aura-canvas p-3">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-aura-emerald" checked={guessCats} onChange={(e) => setGuessCats(e.target.checked)} />
              <span>
                <span className="block font-semibold text-aura-ink">Guess each product&rsquo;s category from its name</span>
                <span className="block text-xs text-aura-muted">This file has no category column. E.g. “…Oil Diffuser…” goes to Reed Diffusers. Check the result on the next screen.</span>
              </span>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-aura-muted">{guessCats ? "Products that don't match a category go to:" : "Put all products in:"}</span>
              <select className={inputCls} value={fallbackCat} onChange={(e) => setFallbackCat(e.target.value)}>
                <CategoryOptions categories={categories} />
              </select>
            </label>
          </div>
        )}
      </section>
    </div>
  );
}

function Stat({ n, label, tone = "text-aura-ink" }: { n: number; label: string; tone?: string }) {
  return (
    <div className="rounded-lg bg-aura-canvas px-4 py-3">
      <p className={`text-2xl font-bold ${tone}`}>{n}</p>
      <p className="text-xs text-aura-muted">{label}</p>
    </div>
  );
}

function Choice({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm font-semibold text-aura-ink">{label}</legend>
      <div className="flex rounded-lg bg-aura-canvas p-1">
        {options.map(([v, l]) => (
          <button
            key={v}
            type="button"
            aria-pressed={value === v}
            onClick={() => onChange(v)}
            className={`flex-1 rounded-md px-2 py-2 text-sm font-semibold transition ${value === v ? "bg-white text-aura-emerald shadow-sm" : "text-aura-muted hover:text-aura-ink"}`}
          >
            {l}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function PreviewRow({ p, updates, cats, onPrice }: { p: Product; updates: boolean; cats: Category[]; onPrice: (price: number, mrp: number) => void }) {
  const [broken, setBroken] = useState(false);
  return (
    <li className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5">
      {p.image && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.image} alt="" loading="lazy" onError={() => setBroken(true)} className="h-11 w-11 rounded-md bg-aura-canvas object-cover" />
      ) : (
        <span className="grid h-11 w-11 place-items-center rounded-md bg-aura-canvas text-[10px] text-aura-muted">No photo</span>
      )}
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-aura-ink">{p.title}</p>
        <p className="truncate text-xs text-aura-muted">
          {categoryPath(cats, p.category)}
          {p.options.length > 0 && ` · ${p.options.map((o) => `${o.values.length} ${o.name.toLowerCase()}`).join(" × ")}`}
          {p.gallery.length > 0 && ` · ${p.gallery.length + 1} photos`}
        </p>
      </div>
      <div className="flex items-center gap-3">
        {p.variants.length ? (
          <div className="text-right">
            <p className="text-sm font-bold text-aura-price">from {formatPrice(p.price)}</p>
            <p className="text-[11px] text-aura-muted">{p.variants.length} variants · edit after import</p>
          </div>
        ) : (
          <PriceEdit price={p.price} mrp={p.mrp} onChange={onPrice} label={p.title} />
        )}
        <span className={`w-12 text-right text-[11px] font-semibold ${updates ? "text-aura-terracotta" : "text-aura-emerald"}`}>{updates ? "Update" : "New"}</span>
      </div>
    </li>
  );
}
