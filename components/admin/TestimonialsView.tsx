"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { clone, useAdmin } from "@/components/admin/AdminContext";
import { Button, IconButton, Toggle } from "@/components/admin/ui";
import TestimonialForm, { newTestimonial } from "@/components/admin/TestimonialForm";
import CustomerReviews from "@/components/admin/CustomerReviews";
import type { Testimonial } from "@/data/products";

export default function TestimonialsView() {
  const { content, update, notify, ask } = useAdmin();
  const list = content.testimonials;

  const set = (i: number, patch: Partial<Testimonial>) => update((d) => Object.assign(d.testimonials[i], patch));
  const move = (i: number, dir: -1 | 1) =>
    update((d) => {
      const l = d.testimonials;
      const j = i + dir;
      if (j < 0 || j >= l.length) return;
      [l[i], l[j]] = [l[j], l[i]];
    });
  const add = () => {
    update((d) =>
      d.testimonials.unshift({ ...newTestimonial(), active: false })
    );
    notify("Testimonial added as hidden. Fill it in, then switch it on.");
  };
  const remove = async (i: number) => {
    const ok = await ask({ title: "Delete this testimonial?", body: `${list[i].name ? `${list[i].name}’s testimonial` : "This testimonial"} will be removed.`, confirm: "Delete", danger: true });
    if (!ok) return;
    const snapshot = clone(content);
    update((d) => d.testimonials.splice(i, 1));
    notify("Testimonial deleted", { undo: snapshot });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-aura-ink">Testimonials</h1>
          <p className="max-w-2xl text-sm text-aura-muted">
            Shown above the footer on product pages. Add what real customers told you (WhatsApp, Instagram, calls), with their permission to use their name and photo.
          </p>
        </div>
        <Button variant="accent" onClick={add} disabled={list.length >= 100}>
          <Plus className="h-4 w-4" /> Add testimonial
        </Button>
      </div>

      <CustomerReviews />

      <h2 className="pt-2 text-lg font-bold text-aura-ink">Testimonials you add</h2>

      {!list.length && (
        <div className="rounded-lg border border-dashed border-black/15 bg-white px-6 py-12 text-center text-sm text-aura-muted">
          No testimonials yet. The section stays hidden on product pages until you add one and switch it on.
        </div>
      )}

      <ul className="space-y-4">
        {list.map((t, i) => (
          <li key={t.id} className={`rounded-lg border border-black/5 bg-white ${t.active ? "" : "opacity-90"}`}>
            <div className="flex flex-wrap items-center gap-2 border-b border-aura-line px-4 py-2.5">
              <span className="truncate text-sm font-bold text-aura-ink">{t.name || `Testimonial ${i + 1}`}</span>
              <span className="ml-auto" />
              <Toggle label="Testimonial visible" checked={t.active} onChange={(v) => set(i, { active: v })} onLabel="Shown" offLabel="Hidden" />
              <IconButton label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                <ArrowUp className="h-4 w-4" />
              </IconButton>
              <IconButton label="Move down" disabled={i === list.length - 1} onClick={() => move(i, 1)}>
                <ArrowDown className="h-4 w-4" />
              </IconButton>
              <IconButton label="Delete testimonial" onClick={() => remove(i)} className="hover:text-red-600">
                <Trash2 className="h-4 w-4" />
              </IconButton>
            </div>

            <div className="p-4">
              <TestimonialForm t={t} onChange={(patch) => set(i, patch)} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
