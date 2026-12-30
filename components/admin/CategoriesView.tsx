"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ChevronRight, CornerDownRight, Palette, Plus, Sparkles, Trash2 } from "lucide-react";
import { clone, uniqueId, useAdmin } from "@/components/admin/AdminContext";
import { Button, Field, IconButton, ImageDrop, Modal, TintPicker, Toggle, inputCls } from "@/components/admin/ui";
import { SUGGESTED_CATEGORIES, applyPresets, planPresets } from "@/data/category-presets";
import { applyIcons, planIcons } from "@/data/category-icons";
import SmartImage from "@/components/SmartImage";
import { SUBNAV_CATEGORY_COUNT, TINTS, slugify, type Category, type StoreContent } from "@/data/products";

/** Comparable form of a name: case, "&"/"and", punctuation and simple plurals don't matter ("Face Serum" = "face serums") */
export const nameKey = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .map((w) => (w.length > 3 ? (/(ss|sh|ch|x)es$/.test(w) ? w.slice(0, -2) : /[^s]s$/.test(w) ? w.slice(0, -1) : w) : w))
    .join(" ");

/** Main categories in order, each followed by its subcategories */
const ordered = (cats: Category[]) => cats.filter((c) => !c.parent).flatMap((t) => [t, ...cats.filter((c) => c.parent === t.id)]);

export default function CategoriesView() {
  const { content, update, notify, ask, go } = useAdmin();
  const [suggest, setSuggest] = useState(false);
  const [iconSet, setIconSet] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newParent, setNewParent] = useState("");
  const [subDraft, setSubDraft] = useState<Record<string, string>>({});
  /** Main categories whose details (picture, colour, subcategories) are open */
  const [open, setOpen] = useState<Set<string>>(new Set());
  const toggleOpen = (id: string, force?: boolean) =>
    setOpen((cur) => {
      const n = new Set(cur);
      if (force ?? !n.has(id)) n.add(id);
      else n.delete(id);
      return n;
    });
  const cats = content.categories;
  const tops = cats.filter((c) => !c.parent);

  const own = new Map<string, number>();
  content.products.forEach((p) => own.set(p.category, (own.get(p.category) ?? 0) + 1));
  const subsOf = (id: string) => cats.filter((c) => c.parent === id);
  const total = (id: string) => (own.get(id) ?? 0) + subsOf(id).reduce((s, c) => s + (own.get(c.id) ?? 0), 0);
  const liveIds = new Set(content.products.filter((p) => p.status === "live").map((p) => p.category));
  const isEmptyOnShop = (c: Category) => !liveIds.has(c.id) && !subsOf(c.id).some((s) => liveIds.has(s.id));

  /** An existing category with the same name at the same level (same main category, or both main) */
  const duplicateOf = (label: string, parent?: string, except?: string) =>
    label.trim() ? cats.find((c) => c.id !== except && (c.parent ?? "") === (parent ?? "") && nameKey(c.label) === nameKey(label)) : undefined;
  const where = (parent?: string) => (parent ? `in ${cats.find((c) => c.id === parent)?.label}` : "as a main category");
  const [flash, setFlash] = useState("");
  const jumpTo = (id: string) => {
    setFlash(id);
    const parent = cats.find((c) => c.id === id)?.parent;
    if (parent) toggleOpen(parent, true);
    setTimeout(() => document.getElementById(`cat-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
    setTimeout(() => setFlash(""), 1800);
  };

  const add = (label: string, parent?: string) => {
    label = label.trim();
    if (!label) return;
    const dup = duplicateOf(label, parent);
    if (dup) {
      notify(`“${dup.label}” already exists ${where(parent)}`);
      jumpTo(dup.id);
      return;
    }
    update((d) => {
      const id = uniqueId(slugify(label), d.categories.map((c) => c.id));
      d.categories.push({ id, label, image: "", tint: TINTS[d.categories.length % TINTS.length].cls, hidden: false, ...(parent ? { parent } : {}) });
      d.categories = ordered(d.categories);
    });
    notify(parent ? `Added “${label}” under ${cats.find((c) => c.id === parent)?.label}` : `Added “${label}”`);
  };

  /** Move a category up/down among its siblings */
  const move = (id: string, dir: -1 | 1) =>
    update((d) => {
      const c = d.categories.find((x) => x.id === id)!;
      const sibs = d.categories.filter((x) => (x.parent ?? "") === (c.parent ?? ""));
      const i = sibs.indexOf(c);
      const j = i + dir;
      if (j < 0 || j >= sibs.length) return;
      const a = d.categories.indexOf(sibs[i]);
      const b = d.categories.indexOf(sibs[j]);
      [d.categories[a], d.categories[b]] = [d.categories[b], d.categories[a]];
      d.categories = ordered(d.categories);
    });

  const setParent = (id: string, parent: string) => {
    const me = cats.find((c) => c.id === id);
    const dup = me && duplicateOf(me.label, parent || undefined, id);
    if (dup) {
      notify(`Can't move: “${dup.label}” already exists ${where(parent || undefined)}`);
      return;
    }
    update((d) => {
      const c = d.categories.find((x) => x.id === id)!;
      if (parent) c.parent = parent;
      else delete c.parent;
      d.categories = ordered(d.categories);
    });
  };

  const remove = async (c: Category) => {
    const ok = await ask({
      title: c.parent ? "Delete this subcategory?" : "Delete this category?",
      body: `“${c.label}” will be removed from the shop menus.`,
      confirm: "Delete",
      danger: true,
    });
    if (!ok) return;
    const snapshot: StoreContent = clone(content);
    update((d) => {
      d.categories = d.categories.filter((x) => x.id !== c.id);
    });
    notify(`Deleted “${c.label}”`, { undo: snapshot });
  };

  const set = (id: string, patch: Partial<Category>) => update((d) => Object.assign(d.categories.find((x) => x.id === id)!, patch));

  const siblingsOf = (c: Category) => cats.filter((x) => (x.parent ?? "") === (c.parent ?? ""));
  const arrows = (c: Category) => {
    const sibs = siblingsOf(c);
    const i = sibs.indexOf(c);
    return (
      <>
        <IconButton label="Move up" disabled={i === 0} onClick={() => move(c.id, -1)}>
          <ArrowUp className="h-4 w-4" />
        </IconButton>
        <IconButton label="Move down" disabled={i === sibs.length - 1} onClick={() => move(c.id, 1)}>
          <ArrowDown className="h-4 w-4" />
        </IconButton>
      </>
    );
  };
  const deleteButton = (c: Category) => {
    const n = own.get(c.id) ?? 0;
    const subs = subsOf(c.id).length;
    const why = n ? `Move its ${n} product${n === 1 ? "" : "s"} first` : subs ? "Delete or move its subcategories first" : c.parent ? "Delete subcategory" : "Delete category";
    return (
      <IconButton label={why} disabled={n > 0 || subs > 0} onClick={() => remove(c)} className="hover:text-red-600">
        <Trash2 className="h-4 w-4" />
      </IconButton>
    );
  };

  return (
    <div className="space-y-5">
      {suggest && <SuggestedCategories onClose={() => setSuggest(false)} />}
      {iconSet && <IconSetDialog onClose={() => setIconSet(false)} />}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-2xl font-bold text-aura-ink">Categories</h1>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setIconSet(true)}>
            <Palette className="h-4 w-4" /> Apply icon set
          </Button>
          <Button variant="outline" onClick={() => setSuggest(true)}>
            <Sparkles className="h-4 w-4" /> Add suggested categories
          </Button>
        </div>
      </div>
      <div className="-mt-3">
        <p className="text-sm text-aura-muted">
          {tops.length} categories · {cats.length - tops.length} subcategories. The order here is the order on the shop. The first {SUBNAV_CATEGORY_COUNT}{" "}
          categories also appear in the menu bar; the rest go under “More”. Categories without live products stay hidden on the shop until they have
          some, unless the switch below is on.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-aura-line bg-white p-4">
        <div>
          <p className="text-sm font-semibold text-aura-ink">Show categories with no products yet</p>
          <p className="text-xs text-aura-muted">Lists every shown main category on the shop and in the menu, even before it has live products.</p>
        </div>
        <Toggle
          label="Show empty categories"
          checked={content.settings.showEmptyCategories}
          onChange={(v) => update((d) => void (d.settings.showEmptyCategories = v))}
          onLabel="On"
          offLabel="Off"
        />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          add(newLabel, newParent || undefined);
          setNewLabel("");
        }}
        className="grid gap-2 rounded-lg border border-black/5 bg-white p-4 sm:grid-cols-[1fr_220px_auto] sm:items-end"
      >
        <Field label="New category">
          <NameSuggest value={newLabel} onChange={setNewLabel} cats={cats} parent={newParent || undefined} onPick={jumpTo} placeholder="e.g. Kitchen & Dining — type to see what exists" />
        </Field>
        <Field label="Inside">
          <select className={inputCls} value={newParent} onChange={(e) => setNewParent(e.target.value)}>
            <option value="">— Main category —</option>
            {tops.map((t) => (
              <option key={t.id} value={t.id}>
                Subcategory of {t.label}
              </option>
            ))}
          </select>
        </Field>
        <Button type="submit" variant="accent" disabled={!newLabel.trim() || !!duplicateOf(newLabel, newParent || undefined)}>
          <Plus className="h-4 w-4" /> Add
        </Button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-aura-ink">{tops.length} main categories</p>
        <div className="flex gap-1 text-sm">
          <button type="button" onClick={() => setOpen(new Set(tops.map((t) => t.id)))} className="rounded-md px-2 py-1 font-semibold text-aura-emerald hover:bg-aura-canvas">
            Expand all
          </button>
          <button type="button" onClick={() => setOpen(new Set())} className="rounded-md px-2 py-1 font-semibold text-aura-emerald hover:bg-aura-canvas">
            Collapse all
          </button>
        </div>
      </div>

      <ul className="divide-y divide-aura-line overflow-hidden rounded-xl border border-aura-line bg-white">
        {tops.map((c, i) => {
          const n = total(c.id);
          const subs = subsOf(c.id);
          const isOpen = open.has(c.id);
          const offShop = !c.hidden && isEmptyOnShop(c) && !content.settings.showEmptyCategories;
          return (
            <li key={c.id} id={`cat-${c.id}`} className={`transition ${flash === c.id ? "bg-aura-emerald/5 ring-2 ring-inset ring-aura-emerald/40" : ""}`}>
              {/* one compact row per main category */}
              <div className={`flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 sm:flex-nowrap ${c.hidden ? "opacity-60" : ""}`}>
                <button
                  type="button"
                  onClick={() => toggleOpen(c.id)}
                  aria-expanded={isOpen}
                  aria-label={`${isOpen ? "Close" : "Open"} ${c.label}`}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-aura-muted hover:bg-aura-canvas hover:text-aura-ink"
                >
                  <ChevronRight className={`h-4 w-4 transition ${isOpen ? "rotate-90" : ""}`} />
                </button>
                <span className="w-5 shrink-0 text-right text-xs tabular-nums text-aura-muted">{i + 1}</span>
                <button
                  type="button"
                  onClick={() => toggleOpen(c.id, true)}
                  title="Change picture or colour"
                  className={`relative h-10 w-10 shrink-0 overflow-hidden rounded-full ring-1 ring-black/5 ${c.tint}`}
                >
                  <span className="absolute inset-0 grid place-items-center p-[22%]">
                    <SmartImage src={c.image} alt="" category={c.id} fit="contain" iconClassName="h-1/2 w-1/2" className="h-full w-full" />
                  </span>
                </button>
                <div className="min-w-0 flex-1 basis-40">
                  <input
                    className={`${inputCls} h-9`}
                    value={c.label}
                    onChange={(e) => set(c.id, { label: e.target.value })}
                    maxLength={60}
                    aria-label={`Name of ${c.label}`}
                  />
                  {duplicateOf(c.label, undefined, c.id) && <span className="mt-1 block text-xs font-semibold text-red-600">Another main category already has this name</span>}
                </div>
                <button
                  type="button"
                  onClick={() => toggleOpen(c.id)}
                  className="w-36 shrink-0 text-left text-xs leading-4 text-aura-muted hover:text-aura-ink"
                >
                  {n} product{n === 1 ? "" : "s"} · {subs.length} sub{subs.length === 1 ? "" : "s"}
                  {offShop && <span className="block text-amber-700">Not on shop yet</span>}
                </button>
                <div className="ml-auto flex shrink-0 items-center gap-1">
                  <Toggle label={`Show ${c.label}`} checked={!c.hidden} onChange={(v) => set(c.id, { hidden: !v })} onLabel="Shown" offLabel="Hidden" />
                  {arrows(c)}
                  {deleteButton(c)}
                </div>
              </div>

              {isOpen && (
                <div className="space-y-4 border-t border-aura-line bg-aura-canvas/60 px-4 py-4 sm:pl-[92px]">
                  <div className="flex flex-wrap items-start gap-5">
                    <div className={`w-28 rounded-lg p-1 ${c.tint}`}>
                      <ImageDrop value={c.image} onChange={(v) => set(c.id, { image: v })} category={c.id} compact label={c.label} className="aspect-square" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="mb-1.5 block text-sm font-semibold text-aura-ink">Tile colour</span>
                      <TintPicker value={c.tint} onChange={(v) => set(c.id, { tint: v })} />
                      {(own.get(c.id) ?? 0) > 0 && (
                        <button type="button" onClick={() => go("products")} className="mt-2 block text-xs text-aura-muted hover:text-aura-emerald">
                          Has products, so it can&rsquo;t be deleted. Open Products
                        </button>
                      )}
                      {subs.length === 0 && tops.length > 1 && (
                        <label className="mt-3 flex items-center gap-2 text-xs text-aura-muted">
                          Or make this a subcategory of
                          <select className="h-8 rounded-md border border-black/10 bg-white px-2 text-xs" value="" onChange={(e) => e.target.value && setParent(c.id, e.target.value)}>
                            <option value="">choose…</option>
                            {tops
                              .filter((t) => t.id !== c.id)
                              .map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.label}
                                </option>
                              ))}
                          </select>
                        </label>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-aura-muted">Subcategories</p>
                    {subs.length === 0 && <p className="mb-2 text-sm text-aura-muted">None yet.</p>}
                    <ul className="divide-y divide-aura-line overflow-hidden rounded-lg border border-aura-line bg-white">
                      {subs.map((s) => {
                        const sn = own.get(s.id) ?? 0;
                        return (
                          <li
                            key={s.id}
                            id={`cat-${s.id}`}
                            className={`grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 px-2 py-1.5 transition sm:grid-cols-[auto_minmax(0,1fr)_72px_170px_auto] ${flash === s.id ? "bg-aura-emerald/5 ring-2 ring-inset ring-aura-emerald/40" : ""} ${s.hidden ? "opacity-60" : ""}`}
                          >
                            <CornerDownRight className="h-4 w-4 shrink-0 text-aura-muted" />
                            <div className="min-w-0">
                              <input
                                className={`${inputCls} h-8 text-sm`}
                                value={s.label}
                                onChange={(e) => set(s.id, { label: e.target.value })}
                                maxLength={60}
                                aria-label={`Name of subcategory ${s.label}`}
                              />
                              {duplicateOf(s.label, s.parent, s.id) && (
                                <span className="mt-1 block text-xs font-semibold text-red-600">&ldquo;{s.label}&rdquo; is already in {c.label}. Rename or delete one</span>
                              )}
                            </div>
                            <span className="col-start-2 text-xs text-aura-muted sm:col-start-auto sm:text-right">
                              {sn} product{sn === 1 ? "" : "s"}
                            </span>
                            <select className={`${inputCls} col-start-2 h-8 text-xs sm:col-start-auto`} value={s.parent} onChange={(e) => setParent(s.id, e.target.value)} aria-label={`Move ${s.label} to`}>
                              {tops.map((t) => (
                                <option key={t.id} value={t.id}>
                                  In {t.label}
                                </option>
                              ))}
                              <option value="">Make it a main category</option>
                            </select>
                            <div className="col-start-2 flex items-center justify-end gap-1 sm:col-start-auto">
                              <Toggle label={`Show ${s.label}`} checked={!s.hidden} onChange={(v) => set(s.id, { hidden: !v })} onLabel="Shown" offLabel="Hidden" />
                              {arrows(s)}
                              {deleteButton(s)}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                    <form
                      className="mt-2 flex items-start gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        add(subDraft[c.id] ?? "", c.id);
                        setSubDraft({ ...subDraft, [c.id]: "" });
                      }}
                    >
                      <NameSuggest
                        small
                        value={subDraft[c.id] ?? ""}
                        onChange={(v) => setSubDraft({ ...subDraft, [c.id]: v })}
                        cats={cats}
                        parent={c.id}
                        onPick={jumpTo}
                        placeholder={`New subcategory in ${c.label}`}
                      />
                      <Button type="submit" variant="outline" className="h-9 shrink-0" disabled={!(subDraft[c.id] ?? "").trim() || !!duplicateOf(subDraft[c.id] ?? "", c.id)}>
                        <Plus className="h-4 w-4" /> Add
                      </Button>
                    </form>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function SuggestedCategories({ onClose }: { onClose: () => void }) {
  const { content, replace, setStock, notify } = useAdmin();
  const [skip, setSkip] = useState<Set<string>>(new Set());
  const [sortProducts, setSortProducts] = useState(true);
  const [addSamples, setAddSamples] = useState(true);
  const plan = planPresets(content, { sortProducts, addSamples, skip });
  const have = new Set(content.categories.map((c) => c.id));
  const changes = plan.newMain.length + plan.newSubs.length + plan.moves.length + plan.samples.length;

  const apply = () => {
    const snapshot: StoreContent = clone(content);
    const { content: next, stock } = applyPresets(content, plan);
    replace(next);
    if (Object.keys(stock).length) setStock(stock);
    notify(
      `Added ${plan.newMain.length} categories and ${plan.newSubs.length} subcategories` +
        (plan.moves.length ? `, sorted ${plan.moves.length} products` : "") +
        (plan.samples.length ? `, added ${plan.samples.length} sample products` : ""),
      { undo: snapshot }
    );
    onClose();
  };

  return (
    <Modal
      title="Add suggested categories"
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="accent" onClick={apply} disabled={!changes}>
            {changes ? "Add them" : "Nothing new to add"}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <p className="text-sm leading-6 text-aura-ink/80">
          Ready-made categories and subcategories for a lifestyle store. This only adds — your existing categories, names and products stay as they are.
          Untick any you don&rsquo;t want.
        </p>
        <ul className="grid gap-3 sm:grid-cols-2">
          {SUGGESTED_CATEGORIES.map((p) => {
            const on = !skip.has(p.id);
            const newSubs = p.subs.filter((s) => !have.has(s.id));
            const exists = have.has(p.id);
            return (
              <li key={p.id} className={`rounded-lg border p-3 transition ${on ? "border-aura-emerald/40 bg-white" : "border-aura-line bg-aura-canvas opacity-60"}`}>
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 accent-aura-emerald"
                    checked={on}
                    onChange={() => setSkip((cur) => {
                      const n = new Set(cur);
                      if (n.has(p.id)) n.delete(p.id);
                      else n.add(p.id);
                      return n;
                    })}
                  />
                  <span className="min-w-0">
                    <span className="block font-semibold text-aura-ink">
                      {p.label}{" "}
                      <span className={`text-xs font-semibold ${exists ? "text-aura-muted" : "text-aura-emerald"}`}>{exists ? "you have this" : "new"}</span>
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-aura-muted">
                      {p.subs.map((s, i) => (
                        <span key={s.id} className={have.has(s.id) ? "" : "font-semibold text-aura-ink/80"}>
                          {s.label}
                          {i < p.subs.length - 1 ? " · " : ""}
                        </span>
                      ))}
                    </span>
                    {exists && newSubs.length === 0 && <span className="mt-1 block text-xs text-aura-muted">All of these are already added.</span>}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>

        <div className="space-y-3 rounded-lg bg-aura-canvas p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-aura-ink">Sort my products into subcategories</p>
              <p className="text-xs text-aura-muted">
                {plan.moves.length ? `${plan.moves.length} products are matched by their names, e.g. ${plan.moves.slice(0, 2).map((m) => `“${m.title}”`).join(", ")}.` : "No products to sort."}
              </p>
            </div>
            <Toggle label="Sort products" checked={sortProducts} onChange={setSortProducts} onLabel="On" offLabel="Off" />
          </div>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-aura-ink">Add sample products to the new categories</p>
              <p className="text-xs text-aura-muted">
                {plan.samples.length
                  ? `${plan.samples.length} products with photos (mugs, bedsheets, earrings, hampers…) so the new categories show on the shop. Edit or delete them any time.`
                  : "Already added, or their categories are unticked."}
              </p>
            </div>
            <Toggle label="Add sample products" checked={addSamples} onChange={setAddSamples} onLabel="On" offLabel="Off" />
          </div>
        </div>
        <p className="text-xs text-aura-muted">
          Will add {plan.newMain.length} categories, {plan.newSubs.length} subcategories
          {plan.moves.length ? `, move ${plan.moves.length} products` : ""}
          {plan.samples.length ? ` and ${plan.samples.length} sample products` : ""}. Categories without live products stay off the shop until they have
          some. You can undo straight after.
        </p>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */

/**
 * Name box that lists existing categories as you type ("ski" → Skincare,
 * Skincare Kits…) and warns when the name already exists at that level.
 */
function NameSuggest({
  value,
  onChange,
  cats,
  parent,
  onPick,
  placeholder,
  small,
}: {
  value: string;
  onChange: (v: string) => void;
  cats: Category[];
  /** Where the new category would go ("" / undefined = main category) */
  parent?: string;
  onPick: (id: string) => void;
  placeholder: string;
  small?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const q = nameKey(value);
  const label = (id?: string) => cats.find((c) => c.id === id)?.label;
  const sameLevel = (c: Category) => (c.parent ?? "") === (parent ?? "");
  const exact = q ? cats.find((c) => sameLevel(c) && nameKey(c.label) === q) : undefined;
  const matches = q
    ? cats
        .map((c) => {
          const k = nameKey(c.label);
          const score = k === q ? 0 : k.startsWith(q) ? 1 : k.split(" ").some((w) => w.startsWith(q)) ? 2 : k.includes(q) ? 3 : 9;
          return { c, score: score + (sameLevel(c) ? 0 : 0.5) };
        })
        .filter((m) => m.score < 9)
        .sort((a, b) => a.score - b.score || a.c.label.localeCompare(b.c.label))
        // a matching main category brings its subcategories along ("ski" → Skincare › Face Serums…)
        .flatMap((m) => (m.c.parent ? [m] : [m, ...cats.filter((x) => x.parent === m.c.id).map((x) => ({ c: x, score: m.score }))]))
        .filter((m, i, a) => a.findIndex((x) => x.c.id === m.c.id) === i)
        .slice(0, 12)
    : [];

  return (
    <div className="relative min-w-0 flex-1">
      <input
        className={`${inputCls} ${small ? "h-9 bg-white text-sm" : ""} ${exact ? "border-red-400" : ""}`}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder={placeholder}
        maxLength={60}
        aria-label={placeholder}
        autoComplete="off"
      />
      {exact && (
        <p className="mt-1 text-xs font-semibold text-red-600">
          “{exact.label}” already exists {parent ? `in ${label(parent)}` : "as a main category"} — no need to add it again.
        </p>
      )}
      {open && matches.length > 0 && (
        <ul className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-lg border border-black/10 bg-white py-1 text-left shadow-xl">
          <li className="px-3 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wide text-aura-muted">Already in your store</li>
          {matches.map(({ c }) => {
            const isDup = exact?.id === c.id;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onPick(c.id);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-3 py-2 pr-3 text-left text-sm hover:bg-aura-canvas ${c.parent && matches.some((m) => m.c.id === c.parent) ? "pl-7" : "pl-3"}`}
                >
                  <span className="min-w-0 truncate">
                    <span className="font-semibold text-aura-ink">{c.label}</span>
                    <span className="ml-2 text-xs text-aura-muted">{c.parent ? `in ${label(c.parent)}` : "Main category"}</span>
                  </span>
                  {isDup ? (
                    <span className="shrink-0 rounded bg-red-50 px-1.5 py-0.5 text-[11px] font-semibold text-red-600">Already exists</span>
                  ) : (
                    <span className="shrink-0 text-[11px] text-aura-muted">Show</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** One-click minimal icons for the category tiles */
function IconSetDialog({ onClose }: { onClose: () => void }) {
  const { content, update, notify } = useAdmin();
  const [replacePhotos, setReplacePhotos] = useState(true);
  const [tint, setTint] = useState("bg-[#ebe2fb]");
  const plan = planIcons(content.categories, replacePhotos);
  const missing = plan.filter((i) => !i.matches.length && !i.keptPhoto.length);
  const [create, setCreate] = useState<Set<string>>(() => new Set(missing.map((i) => i.preset.id)));
  const updates = plan.reduce((n, i) => n + i.matches.length, 0);
  const adds = missing.filter((i) => create.has(i.preset.id)).length;
  const covered = new Set(plan.flatMap((i) => [...i.matches, ...i.keptPhoto].map((c) => c.id)));
  const uncovered = content.categories.filter((c) => !c.parent && !covered.has(c.id));

  const apply = () => {
    const snapshot: StoreContent = clone(content);
    update((d) => {
      d.categories = applyIcons(d.categories, planIcons(d.categories, replacePhotos), create, tint);
    });
    notify(`Icons set on ${updates} categories` + (adds ? `, added ${adds} new` : ""), { undo: snapshot });
    onClose();
  };

  return (
    <Modal
      title="Apply icon set"
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="accent" onClick={apply} disabled={!updates && !adds}>
            {updates || adds ? "Apply" : "Nothing to change"}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <p className="text-sm leading-6 text-aura-ink/80">
          Minimal matching icons for the &ldquo;Shop by category&rdquo; tiles. Your categories are matched by name; nothing is renamed or deleted, and you can undo.
        </p>
        <ul className="grid gap-3 sm:grid-cols-2">
          {plan.map(({ preset, matches, keptPhoto }) => {
            const isNew = !matches.length && !keptPhoto.length;
            const on = !isNew || create.has(preset.id);
            return (
              <li key={preset.id} className={`flex items-center gap-3 rounded-lg border p-3 ${on ? "border-aura-emerald/40 bg-white" : "border-aura-line bg-aura-canvas opacity-60"}`}>
                <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-full border border-black/5 ${tint}`}>
                  <img src={preset.icon} alt="" className="h-9 w-9" />
                </span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block font-semibold text-aura-ink">{preset.label}</span>
                  <span className="block text-xs leading-5 text-aura-muted">
                    {matches.length
                      ? `Goes on: ${matches.map((m) => m.label).join(", ")}`
                      : keptPhoto.length
                        ? `Keeps the photo on ${keptPhoto.map((m) => m.label).join(", ")}`
                        : "You don't have this category yet"}
                  </span>
                </span>
                {isNew && (
                  <label className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-aura-ink">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-aura-emerald"
                      checked={create.has(preset.id)}
                      onChange={() =>
                        setCreate((cur) => {
                          const n = new Set(cur);
                          if (n.has(preset.id)) n.delete(preset.id);
                          else n.add(preset.id);
                          return n;
                        })
                      }
                    />
                    Add
                  </label>
                )}
              </li>
            );
          })}
        </ul>
        {uncovered.length > 0 && (
          <p className="text-xs leading-5 text-aura-muted">
            No matching icon, so these keep their tile as it is: {uncovered.map((c) => c.label).join(", ")}. For one consistent look, move their products into the
            categories above, or hide them.
          </p>
        )}
        <div className="space-y-3 rounded-lg bg-aura-canvas p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-aura-ink">Replace photos already on tiles</p>
              <p className="text-xs text-aura-muted">Off keeps any tile photo you uploaded and only fills the rest.</p>
            </div>
            <Toggle label="Replace photos" checked={replacePhotos} onChange={setReplacePhotos} onLabel="On" offLabel="Off" />
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold text-aura-ink">Tile colour</p>
            <TintPicker value={tint} onChange={setTint} />
          </div>
        </div>
        <p className="text-xs text-aura-muted">New categories stay hidden on the shop until they have live products.</p>
      </div>
    </Modal>
  );
}
