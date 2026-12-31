"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { LoaderCircle, Store } from "lucide-react";
import Logo, { logoFor } from "@/components/Logo";
import type { Appearance } from "@/data/theme";
import { inputCls } from "@/components/admin/ui";

export default function SellerLogin({ logo, brandName }: { logo?: Appearance; brandName: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/seller/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) }).catch(() => null);
    if (res?.ok) {
      window.location.href = "/seller";
      return;
    }
    setBusy(false);
    setError(res ? (await res.json().catch(() => ({}))).error || "Couldn't sign in." : "Couldn't reach the server.");
  };

  return (
    <div className="grid min-h-screen place-items-center bg-aura-deep px-4 py-10">
      <form onSubmit={submit} className="w-full max-w-sm rounded-xl bg-white p-7 shadow-2xl">
        <div className="-mx-7 -mt-7 mb-6 rounded-t-xl bg-aura-night px-7 py-5 text-white">
          <Logo {...logoFor(logo, "header")} href="/" />
        </div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-aura-ink">
          <Store className="h-5 w-5 text-aura-terracotta" /> Seller sign in
        </h1>
        <p className="mt-1 text-sm text-aura-muted">Manage your products, stock and orders on {brandName}.</p>
        <label className="mt-5 block">
          <span className="mb-1.5 block text-sm font-semibold text-aura-ink">Email</span>
          <input className={inputCls} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" autoFocus />
        </label>
        <label className="mt-4 block">
          <span className="mb-1.5 block text-sm font-semibold text-aura-ink">Password</span>
          <input className={inputCls} type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
        </label>
        {error && <p className="mt-3 text-sm font-medium text-red-600">{error}</p>}
        <button type="submit" disabled={busy} className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-aura-emerald font-semibold text-white hover:bg-aura-deep disabled:opacity-60">
          {busy && <LoaderCircle className="h-4 w-4 animate-spin" />} Sign in
        </button>
        <p className="mt-4 text-center text-sm text-aura-muted">
          New seller?{" "}
          <Link href="/sell" className="font-semibold text-aura-emerald hover:underline">
            Apply to sell
          </Link>
        </p>
        <p className="mt-2 text-center text-xs text-aura-muted">Forgot your password? Ask {brandName} to send you a new one.</p>
      </form>
    </div>
  );
}
