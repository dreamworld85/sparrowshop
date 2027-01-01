"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { CircleCheck, LoaderCircle } from "lucide-react";
import { INDIAN_STATES } from "@/data/products";
import { inputCls } from "@/components/admin/ui";

const blank = {
  storeName: "",
  name: "",
  email: "",
  phone: "",
  password: "",
  about: "",
  gstin: "",
  pan: "",
  address: { line1: "", line2: "", city: "", state: "Kerala", pincode: "" },
  bank: { holder: "", account: "", ifsc: "", upi: "" },
  agree: false,
};

/** "Sell on EVERSELL" application form */
export default function SellerSignup({ brandName, commission }: { brandName: string; commission: number }) {
  const [f, setF] = useState(blank);
  const [account2, setAccount2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const set = (patch: Partial<typeof blank>) => setF((x) => ({ ...x, ...patch }));
  const setAddr = (patch: Partial<typeof blank.address>) => setF((x) => ({ ...x, address: { ...x.address, ...patch } }));
  const setBank = (patch: Partial<typeof blank.bank>) => setF((x) => ({ ...x, bank: { ...x.bank, ...patch } }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (f.bank.account !== account2) return setError("The two bank account numbers don't match.");
    setBusy(true);
    const res = await fetch("/api/seller/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) }).catch(() => null);
    setBusy(false);
    if (res?.ok) return setDone(true);
    setError(res ? (await res.json().catch(() => ({}))).error || "Couldn't send the application." : "Couldn't reach the server. Check your connection.");
  };

  if (done)
    return (
      <div className="rounded-xl border border-black/5 bg-white p-8 text-center shadow-sm">
        <CircleCheck className="mx-auto h-12 w-12 text-emerald-600" />
        <h2 className="mt-3 text-xl font-bold text-aura-ink">Application received</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-aura-muted">
          Thanks, {f.name.split(" ")[0]}! We&rsquo;ll check {f.storeName}&rsquo;s details and approve your seller account, usually within 1–2 working days. You can
          sign in to your seller dashboard any time to see the status.
        </p>
        <Link href="/seller" className="mt-5 inline-flex h-11 items-center rounded-lg bg-aura-emerald px-5 text-sm font-semibold text-white hover:bg-aura-deep">
          Go to seller dashboard
        </Link>
      </div>
    );

  return (
    <form onSubmit={submit} className="space-y-6 rounded-xl border border-black/5 bg-white p-5 shadow-sm sm:p-7">
      <Section title="Your business">
        <L label="Store or brand name" span>
          <input className={inputCls} value={f.storeName} onChange={(e) => set({ storeName: e.target.value })} maxLength={60} required placeholder="Shown to customers as “Sold by …”" />
        </L>
        <L label="What do you sell?" span>
          <textarea
            className={`${inputCls} h-24 py-2`}
            value={f.about}
            onChange={(e) => set({ about: e.target.value })}
            maxLength={1000}
            required
            placeholder="e.g. Handmade bamboo kitchenware, made in Wayanad. About 30 products."
          />
        </L>
        <L label="GSTIN (optional)">
          <input className={`${inputCls} uppercase`} value={f.gstin} onChange={(e) => set({ gstin: e.target.value })} maxLength={15} placeholder="32ABCDE1234F1Z5" />
        </L>
        <L label="PAN (optional)">
          <input className={`${inputCls} uppercase`} value={f.pan} onChange={(e) => set({ pan: e.target.value })} maxLength={10} placeholder="ABCDE1234F" />
        </L>
      </Section>

      <Section title="Contact & sign-in">
        <L label="Contact person">
          <input className={inputCls} value={f.name} onChange={(e) => set({ name: e.target.value })} maxLength={80} required autoComplete="name" />
        </L>
        <L label="Mobile number">
          <input className={inputCls} value={f.phone} onChange={(e) => set({ phone: e.target.value })} inputMode="tel" maxLength={14} required autoComplete="tel" />
        </L>
        <L label="Email (you sign in with this)">
          <input className={inputCls} type="email" value={f.email} onChange={(e) => set({ email: e.target.value })} maxLength={120} required autoComplete="email" />
        </L>
        <L label="Password">
          <input className={inputCls} type="password" value={f.password} onChange={(e) => set({ password: e.target.value })} minLength={8} required autoComplete="new-password" placeholder="At least 8 characters" />
        </L>
      </Section>

      <Section title="Pickup address (where you ship from)">
        <L label="Address line 1" span>
          <input className={inputCls} value={f.address.line1} onChange={(e) => setAddr({ line1: e.target.value })} maxLength={160} required />
        </L>
        <L label="Address line 2 (optional)" span>
          <input className={inputCls} value={f.address.line2} onChange={(e) => setAddr({ line2: e.target.value })} maxLength={160} />
        </L>
        <L label="City / town">
          <input className={inputCls} value={f.address.city} onChange={(e) => setAddr({ city: e.target.value })} maxLength={60} required />
        </L>
        <L label="Pincode">
          <input className={inputCls} value={f.address.pincode} onChange={(e) => setAddr({ pincode: e.target.value })} inputMode="numeric" maxLength={6} required />
        </L>
        <L label="State" span>
          <select className={inputCls} value={f.address.state} onChange={(e) => setAddr({ state: e.target.value })}>
            {INDIAN_STATES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </L>
      </Section>

      <Section title="Bank details for payouts" note="We pay your earnings (your own selling price for each delivered item) to this account. Only EVERSELL admins can see it.">
        <L label="Account holder name" span>
          <input className={inputCls} value={f.bank.holder} onChange={(e) => setBank({ holder: e.target.value })} maxLength={100} required />
        </L>
        <L label="Account number">
          <input className={inputCls} value={f.bank.account} onChange={(e) => setBank({ account: e.target.value.replace(/\D/g, "") })} inputMode="numeric" maxLength={18} required autoComplete="off" />
        </L>
        <L label="Account number again">
          <input className={inputCls} value={account2} onChange={(e) => setAccount2(e.target.value.replace(/\D/g, ""))} inputMode="numeric" maxLength={18} required autoComplete="off" />
        </L>
        <L label="IFSC">
          <input className={`${inputCls} uppercase`} value={f.bank.ifsc} onChange={(e) => setBank({ ifsc: e.target.value })} maxLength={11} required placeholder="SBIN0001234" />
        </L>
        <L label="UPI id (optional)">
          <input className={inputCls} value={f.bank.upi} onChange={(e) => setBank({ upi: e.target.value })} maxLength={60} placeholder="name@bank" />
        </L>
      </Section>

      <label className="flex items-start gap-3 rounded-lg bg-aura-canvas p-4 text-sm leading-6 text-aura-ink">
        <input type="checkbox" className="mt-1 h-4 w-4 accent-aura-emerald" checked={f.agree} onChange={(e) => set({ agree: e.target.checked })} />
        <span>
          I agree to sell on {brandName} on its terms: every product is checked before it goes live, I pack and ship my orders on time, and {brandName} keeps a{" "}
          EVERSELL adds a {commission}% commission on top of your selling price, so shoppers pay a little more and you get your full price for every delivered sale, paid to the bank account above.
        </span>
      </label>

      {error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={busy || !f.agree}
          className="inline-flex h-12 items-center gap-2 rounded-lg bg-aura-emerald px-6 font-semibold text-white hover:bg-aura-deep disabled:opacity-50"
        >
          {busy && <LoaderCircle className="h-4 w-4 animate-spin" />} Send application
        </button>
        <span className="text-sm text-aura-muted">
          Already a seller?{" "}
          <Link href="/seller/login" className="font-semibold text-aura-emerald hover:underline">
            Sign in
          </Link>
        </span>
      </div>
    </form>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="text-base font-bold text-aura-ink">{title}</legend>
      {note && <p className="mt-0.5 text-xs text-aura-muted">{note}</p>}
      <div className="mt-3 grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function L({ label, span, children }: { label: string; span?: boolean; children: ReactNode }) {
  return (
    <label className={`block ${span ? "sm:col-span-2" : ""}`}>
      <span className="mb-1.5 block text-sm font-semibold text-aura-ink">{label}</span>
      {children}
    </label>
  );
}
