"use client";

import { createContext, useContext } from "react";
import type { Inventory, StoreContent } from "@/data/products";

export type Updater = (draft: StoreContent) => void;

export interface ToastOpts {
  undo?: StoreContent;
  tone?: "ok" | "error";
}

export interface AdminValue {
  content: StoreContent;
  /** Mutate a copy of the content; it is saved automatically. */
  update: (fn: Updater) => void;
  /** Replace the whole content (used by Undo). */
  replace: (next: StoreContent) => void;
  notify: (message: string, opts?: ToastOpts) => void;
  ask: (o: { title: string; body: string; confirm: string; danger?: boolean }) => Promise<boolean>;
  openProduct: (id: string | "new") => void;
  go: (view: View, filter?: string) => void;
  /** Every image already used anywhere, for "choose from images already used" */
  library: string[];
  /** Stock per product / variant id (saved separately from the catalogue) */
  inventory: Inventory;
  setStock: (changes: Inventory) => void;
  razorpay: { configured: boolean; test: boolean; webhook: boolean };
  /** true while ADMIN_PASSWORD isn't set in the hosting panel */
  defaultPassword: boolean;
  /** Email + sign-in services set up in .env.local */
  services: {
    email: { configured: boolean; from: string; host: string };
    google: boolean;
    facebook: boolean;
    sms: "msg91" | "twilio" | "fast2sms" | "test" | null;
    siteUrl: string;
  };
  /** Resolves once the latest edits are saved (or after a few seconds) */
  whenSaved: () => Promise<void>;
  /** Orders waiting for action, for the nav badge */
  pendingOrders: number;
  refreshPending: () => void;
}

export type View = "overview" | "orders" | "products" | "sections" | "categories" | "banners" | "coupons" | "testimonials" | "customers" | "appearance" | "pages" | "settings" | "sellers" | "sellerProducts";

export const AdminCtx = createContext<AdminValue | null>(null);

export function useAdmin() {
  const v = useContext(AdminCtx);
  if (!v) throw new Error("useAdmin must be used inside <AdminApp>");
  return v;
}

export const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** Unique id from a title, e.g. "Rose Face Mist" → "rose-face-mist" (or "-2", "-3"…) */
export function uniqueId(base: string, taken: Iterable<string>) {
  const set = new Set(taken);
  let id = base || "item";
  let n = 2;
  while (set.has(id)) id = `${base}-${n++}`;
  return id;
}
