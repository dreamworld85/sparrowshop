"use client";

import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { uniqueId, useAdmin } from "@/components/admin/AdminContext";
import { inputCls } from "@/components/admin/ui";
import { nameKey } from "@/components/admin/CategoriesView";
import { TINTS, slugify, type Category } from "@/data/products";

/**
 * Main category + subcategory for a product. Shoppers' categories are picked from a
 * type-ahead list; a name that doesn't exist yet can be created on the spot
 * (and then shows up in Admin → Categories too).
 */
export default function CategoryPicker({ value, onChange, error }: { value: string; onChange: (id: string) => void; error?: string }) {
  const { content, update, notify } = useAdmin();
  const cats = content.categories;
  const current = cats.find((c) => c.id === value);
  const main = current?.parent ? cats.find((c) => c.id === current.parent) : current;
  const sub = current?.parent ? current : undefined;
  const mains = cats.filter((c) => !c.parent);
  const subs = main ? cats.filter((c) => c.parent === main.id) : [];

  /** Adds a category (or returns the existing one with the same name at that level) */
  const create = (label: string, parent?: string): string => {
    label = label.trim().replace(/\s+/g, " ").slice(0, 60);
    const same = cats.find((c) => (c.parent ?? "") === (parent ?? "") && nameKey(c.label) === nameKey(label));
    if (same) return same.id;
    const id = uniqueId(slugify(label), cats.map((c) => c.id));
    update((d) => {
      const cat: Category = { id, label, image: "", tint: TINTS[d.categories.length % TINTS.length].cls, hidden: false, ...(parent ? { parent } : {}) };
      if (parent) {
        // keep subcategories right after their main category
        let at = d.categories.findIndex((c) => c.id === parent);
        while (at + 1 < d.categories.length && d.categories[at + 1].parent === parent) at++;
        d.categories.splice(at + 1, 0, cat);
      } else d.categories.push(cat);
    });
    notify(parent ? `New subcategory “${label}” added` : `New main category “${label}” added`);
    return id;
  };

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Combo
        label="Main category"
        placeholder="Type or choose, e.g. Skincare"
        options={mains}
        selected={main}
        error={error}
        hint={mains.length ? `${mains.length} existing` : "No categories yet: type a name to create one"}
        onPick={(id) => onChange(id)}
        onCreate={(label) => onChange(create(label))}
      />
      <Combo
        label="Subcategory (optional)"
        placeholder={main ? `e.g. Face Serums in ${main.label}` : "Choose a main category first"}
        disabled={!main}
        options={subs}
        selected={sub}
        hint={main ? (subs.length ? `${subs.length} in ${main.label}. Leave empty to use ${main.label} only.` : `${main.label} has no subcategories yet`) : undefined}
        onPick={(id) => onChange(id)}
        onClear={main ? () => onChange(main.id) : undefined}
        onCreate={(label) => main && onChange(create(label, main.id))}
      />
    </div>
  );
}

function Combo({
  label,
  placeholder,
  options,
  selected,
  onPick,
  onCreate,
  onClear,
  disabled,
  error,
  hint,
}: {
  label: string;
  placeholder: string;
  options: Category[];
  selected?: Category;
  onPick: (id: string) => void;
  onCreate: (label: string) => void;
  onClear?: () => void;
  disabled?: boolean;
  error?: string;
  hint?: string;
}) {
  const [text, setText] = useState<string | null>(null); // null = show the selected name
  const [open, setOpen] = useState(false);
  const shown = text ?? selected?.label ?? "";
  const q = nameKey(text ?? "");
  const exact = q ? options.find((c) => nameKey(c.label) === q) : undefined;
  const list = (q ? options.filter((c) => nameKey(c.label).includes(q) || c.label.toLowerCase().includes((text ?? "").trim().toLowerCase())) : options).slice(0, 50);
  const canCreate = !!(text ?? "").trim() && !exact;

  const pick = (id: string) => {
    onPick(id);
    setText(null);
    setOpen(false);
  };
  const createNow = () => {
    onCreate((text ?? "").trim());
    setText(null);
    setOpen(false);
  };

  return (
    <div className="relative min-w-0">
      <span className="mb-1.5 block text-sm font-semibold text-aura-ink">{label}</span>
      <input
        className={`${inputCls} ${error ? "border-red-400" : ""} disabled:bg-aura-canvas disabled:text-aura-muted`}
        value={shown}
        disabled={disabled}
        placeholder={placeholder}
        onFocus={() => {
          setText("");
          setOpen(true);
        }}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
        }}
        onBlur={() =>
          setTimeout(() => {
            setOpen(false);
            setText(null);
          }, 180)
        }
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (exact) pick(exact.id);
            else if (canCreate) createNow();
            else if (list.length === 1) pick(list[0].id);
          }
          if (e.key === "Escape") (e.target as HTMLInputElement).blur();
        }}
        aria-label={label}
        autoComplete="off"
        maxLength={60}
      />
      {open && !disabled && (list.length > 0 || canCreate || (onClear && selected)) && (
        <ul className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-lg border border-black/10 bg-white py-1 text-sm shadow-xl">
          {onClear && selected && !q && (
            <li>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => (onClear(), setText(null), setOpen(false))} className="w-full px-3 py-2 text-left text-aura-muted hover:bg-aura-canvas">
                No subcategory
              </button>
            </li>
          )}
          {list.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(c.id)}
                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-aura-ink hover:bg-aura-canvas"
              >
                <span className="truncate">
                  {c.label}
                  {c.hidden && <span className="text-xs text-aura-muted"> (hidden)</span>}
                </span>
                {selected?.id === c.id && <Check className="h-4 w-4 shrink-0 text-aura-emerald" />}
              </button>
            </li>
          ))}
          {canCreate && (
            <li className="border-t border-aura-line">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={createNow}
                className="flex w-full items-center gap-2 px-3 py-2 text-left font-semibold text-aura-emerald hover:bg-aura-sage"
              >
                <Plus className="h-4 w-4" /> Create “{(text ?? "").trim()}”
              </button>
            </li>
          )}
        </ul>
      )}
      {error ? <span className="mt-1 block text-xs font-medium text-red-600">{error}</span> : hint ? <span className="mt-1 block text-xs text-aura-muted">{hint}</span> : null}
    </div>
  );
}
