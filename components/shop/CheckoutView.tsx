"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Banknote, Check, CreditCard, LoaderCircle, Lock, Pencil, Plus, ShieldCheck } from "lucide-react";
import SmartImage from "@/components/SmartImage";
import { useStore } from "@/context/StoreContext";
import { INDIAN_STATES, deliveryWindow, formatPrice } from "@/data/products";
import { gstinProblem } from "@/data/gst";
import { EMAIL_RE, PHONE_RE, addressErrors, cleanPhone, formatAddress, type Address, type PaymentMethod } from "@/data/orders";
import { PriceDetails } from "@/components/shop/CartView";
import { loadCoupon, saveCoupon, useQuote } from "@/components/shop/useQuote";

const ADDRESS_KEY = "aura_address_v1";
const blank: Address = { name: "", phone: "", line1: "", line2: "", landmark: "", city: "", state: "", pincode: "" };

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (e: string, cb: (r: unknown) => void) => void };
  }
}

function loadRazorpay(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

export default function CheckoutView({ razorpay }: { razorpay: { available: boolean; test: boolean } }) {
  const router = useRouter();
  const { cart, cartReady, clearCart, customer, customerReady, storefront, notify } = useStore();
  const [coupon, setCoupon] = useState("");
  useEffect(() => setCoupon(loadCoupon()), []);

  const [payment, setPayment] = useState<PaymentMethod>(razorpay.available ? "razorpay" : "cod");

  const [contact, setContact] = useState({ name: "", phone: "", email: "" });
  const [address, setAddress] = useState<Address>(blank);
  const [chosen, setChosen] = useState<number>(-1); // index of a saved address, -1 = form
  const [saveAddr, setSaveAddr] = useState(true);
  // optional GST details for a business purchase / separate billing address
  const [bizOpen, setBizOpen] = useState(false);
  const [diffBill, setDiffBill] = useState(false);
  const [billing, setBilling] = useState<Address>(blank);
  const [gstin, setGstin] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  /* prefill: signed-in customer, or the last address used on this device */
  useEffect(() => {
    if (!customerReady) return;
    if (customer) {
      setContact({ name: customer.name, phone: customer.phone, email: customer.email });
      if (customer.addresses.length) setChosen(0);
      else setAddress((a) => ({ ...a, name: customer.name, phone: customer.phone }));
    } else {
      try {
        const saved = JSON.parse(localStorage.getItem(ADDRESS_KEY) || "null") as { contact: typeof contact; address: Address } | null;
        if (saved) {
          setContact(saved.contact);
          setAddress(saved.address);
        }
      } catch {
        /* ignore */
      }
    }
  }, [customer, customerReady]);

  const finalAddress = chosen >= 0 && customer ? customer.addresses[chosen] : address;
  // the delivery charge follows the address pincode (Kerala / outside Kerala)
  const { quote, loading } = useQuote(coupon, payment, finalAddress?.pincode);

  useEffect(() => {
    if (!quote.codAvailable && payment === "cod" && razorpay.available) setPayment("razorpay");
  }, [quote.codAvailable, payment, razorpay.available]);
  const aErr = useMemo(() => (chosen >= 0 ? {} : addressErrors(address)), [address, chosen]);
  const cErr: Partial<Record<"name" | "phone" | "email", string>> = {};
  if (!customer) {
    if (!contact.name.trim()) cErr.name = "Enter your name";
    if (!PHONE_RE.test(cleanPhone(contact.phone))) cErr.phone = "Enter a 10-digit mobile number";
    if (contact.email && !EMAIL_RE.test(contact.email)) cErr.email = "Enter a valid email";
  } else if (!customer.email && contact.email && !EMAIL_RE.test(contact.email)) cErr.email = "Enter a valid email";
  const bErr = useMemo(() => (bizOpen && diffBill ? addressErrors(billing) : {}), [bizOpen, diffBill, billing]);
  const gstErr = bizOpen && gstin ? gstinProblem(gstin, diffBill ? billing.state : finalAddress?.state) : "";
  const payOk = (payment === "cod" && quote.codAvailable) || (payment === "razorpay" && razorpay.available);

  if (cartReady && !cart.length && !busy)
    return (
      <main className="mx-auto max-w-lg px-6 py-20 text-center">
        <h1 className="text-2xl font-bold text-aura-ink">Your bag is empty</h1>
        <Link href="/products" className="mt-6 inline-block rounded-lg bg-aura-terracotta px-6 py-3 text-sm font-bold text-white">
          Continue shopping
        </Link>
      </main>
    );

  const place = async () => {
    setTried(true);
    setError("");
    if (Object.keys(aErr).length || Object.keys(cErr).length || Object.keys(bErr).length || gstErr) {
      document.querySelector("[data-invalid=true]")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (!payOk) return setError("Choose a payment method.");
    if (!quote.ok) return setError("Some items in your bag changed. Please review your bag.");
    setBusy(true);
    if (!customer) {
      try {
        localStorage.setItem(ADDRESS_KEY, JSON.stringify({ contact, address }));
      } catch {
        /* ignore */
      }
    }
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lines: cart,
          coupon,
          payment,
          contact: customer
            ? { name: customer.name || finalAddress.name, phone: customer.phone || finalAddress.phone, email: customer.email || contact.email }
            : contact,
          address: finalAddress,
          billing: bizOpen && diffBill ? billing : undefined,
          gstin: bizOpen && gstin ? gstin : undefined,
          saveAddress: !!customer && chosen < 0 && saveAddr,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        url?: string;
        orderId?: string;
        razorpay?: Record<string, unknown> & { prefill: Record<string, string> };
      };
      if (!res.ok || !data.url) {
        setBusy(false);
        if (data.error?.toLowerCase().includes("coupon")) {
          saveCoupon("");
          setCoupon("");
        }
        return setError(data.error || "Couldn't place the order. Please try again.");
      }
      // the order exists now (stock is held for it), so the bag can be emptied
      clearCart();
      saveCoupon("");
      if (!data.razorpay) {
        router.push(data.url);
        return;
      }
      const ok = await loadRazorpay();
      if (!ok || !window.Razorpay) {
        notify("Couldn't load the payment window", "You can pay from your order page", "error");
        router.push(data.url);
        return;
      }
      const key = new URL(data.url, window.location.origin).searchParams.get("key");
      const rzp = new window.Razorpay({
        ...data.razorpay,
        order_id: data.razorpay.orderId,
        currency: "INR",
        theme: { color: getComputedStyle(document.documentElement).getPropertyValue("--color-aura-deep").trim() || "#5b2bd0" },
        handler: async (r: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => {
          const v = await fetch("/api/checkout/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId: data.orderId, key, ...r }),
          });
          router.push(v.ok ? `${data.url}&paid=1` : data.url!);
        },
        modal: { ondismiss: () => router.push(data.url!) },
      });
      rzp.open();
    } catch {
      setBusy(false);
      setError("Couldn't reach the store. Check your connection and try again.");
    }
  };

  const setA = (k: keyof Address, v: string) => setAddress((a) => ({ ...a, [k]: v }));

  return (
    <main className="mx-auto max-w-[1180px] px-3 pb-32 pt-5 sm:px-4 lg:px-6 lg:pb-10">
      <h1 className="mb-1 flex items-center gap-2 text-xl font-bold text-aura-ink sm:text-2xl">
        <Lock className="h-5 w-5 text-aura-emerald" /> Checkout
      </h1>
      <p className="mb-5 text-sm text-aura-muted">Estimated delivery {deliveryWindow(storefront.settings)}</p>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          {/* 1. contact */}
          <Step n={1} title="Contact details" done={!!customer}>
            {customer ? (
              <>
                <p className="text-sm text-aura-ink">
                  Signed in as <b>{customer.name || `+91 ${customer.phone}`}</b>
                  {customer.email ? ` · ${customer.email}` : ""}
                </p>
                {!customer.email && (
                  <div className="mt-3 max-w-md">
                    <TextField
                      label="Email (for order updates, optional)"
                      value={contact.email}
                      onChange={(v) => setContact({ ...contact, email: v.trim() })}
                      error={tried ? cErr.email : ""}
                      autoComplete="email"
                      inputMode="email"
                    />
                  </div>
                )}
              </>
            ) : (
              <>
                <p className="mb-3 text-sm text-aura-muted">
                  Checking out as a guest.{" "}
                  <Link href="/account?next=/checkout" className="font-semibold text-aura-emerald hover:underline">
                    Sign in
                  </Link>{" "}
                  to use saved addresses and see your orders.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField label="Full name" value={contact.name} onChange={(v) => setContact({ ...contact, name: v })} error={tried ? cErr.name : ""} autoComplete="name" />
                  <TextField
                    label="Mobile number"
                    value={contact.phone}
                    onChange={(v) => setContact({ ...contact, phone: v.replace(/[^\d+ ]/g, "").slice(0, 14) })}
                    error={tried ? cErr.phone : ""}
                    autoComplete="tel"
                    inputMode="tel"
                    prefix="+91"
                  />
                  <TextField
                    label="Email (for order updates, optional)"
                    value={contact.email}
                    onChange={(v) => setContact({ ...contact, email: v.trim() })}
                    error={tried ? cErr.email : ""}
                    autoComplete="email"
                    inputMode="email"
                    className="sm:col-span-2"
                  />
                </div>
              </>
            )}
          </Step>

          {/* 2. address */}
          <Step n={2} title="Delivery address">
            {customer && customer.addresses.length > 0 && (
              <div className="mb-3 space-y-2">
                {customer.addresses.map((a, i) => (
                  <label
                    key={i}
                    className={`flex cursor-pointer gap-3 rounded-lg border p-3 transition ${chosen === i ? "border-aura-emerald bg-aura-sage/40" : "border-aura-line hover:border-aura-emerald/40"}`}
                  >
                    <input type="radio" name="addr" checked={chosen === i} onChange={() => setChosen(i)} className="mt-1 h-4 w-4 accent-aura-emerald" />
                    <span className="text-sm">
                      <b className="text-aura-ink">{a.name}</b> <span className="text-aura-muted">· {a.phone}</span>
                      <span className="mt-0.5 block text-aura-ink/80">{formatAddress(a)}</span>
                    </span>
                  </label>
                ))}
                <button
                  onClick={() => {
                    setChosen(-1);
                    setAddress({ ...blank, name: customer.name, phone: customer.phone });
                  }}
                  className={`flex w-full items-center gap-2 rounded-lg border border-dashed p-3 text-sm font-semibold ${chosen < 0 ? "border-aura-emerald text-aura-emerald" : "border-black/20 text-aura-ink/80"}`}
                >
                  <Plus className="h-4 w-4" /> Add a new address
                </button>
              </div>
            )}
            {chosen < 0 && (
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField label="Full name" value={address.name} onChange={(v) => setA("name", v)} error={tried ? aErr.name : ""} autoComplete="shipping name" />
                <TextField
                  label="Mobile number"
                  value={address.phone}
                  onChange={(v) => setA("phone", v.replace(/[^\d+ ]/g, "").slice(0, 14))}
                  error={tried ? aErr.phone : ""}
                  autoComplete="shipping tel"
                  inputMode="tel"
                  prefix="+91"
                />
                <TextField
                  label="Flat / house no., building, street"
                  value={address.line1}
                  onChange={(v) => setA("line1", v)}
                  error={tried ? aErr.line1 : ""}
                  autoComplete="shipping address-line1"
                  className="sm:col-span-2"
                />
                <TextField label="Area / locality (optional)" value={address.line2} onChange={(v) => setA("line2", v)} autoComplete="shipping address-line2" />
                <TextField label="Landmark (optional)" value={address.landmark} onChange={(v) => setA("landmark", v)} />
                <TextField
                  label="Pincode"
                  value={address.pincode}
                  onChange={(v) => setA("pincode", v.replace(/\D/g, "").slice(0, 6))}
                  error={tried ? aErr.pincode : ""}
                  autoComplete="shipping postal-code"
                  inputMode="numeric"
                />
                <TextField label="City / town" value={address.city} onChange={(v) => setA("city", v)} error={tried ? aErr.city : ""} autoComplete="shipping address-level2" />
                <label className="block sm:col-span-2" data-invalid={tried && !!aErr.state}>
                  <span className="mb-1 block text-sm font-medium text-aura-ink">State</span>
                  <select
                    value={address.state}
                    onChange={(e) => setA("state", e.target.value)}
                    autoComplete="shipping address-level1"
                    className={`h-12 w-full rounded-lg border bg-white px-3 text-[16px] outline-none focus:border-aura-emerald ${tried && aErr.state ? "border-red-500" : "border-black/15"}`}
                  >
                    <option value="">Choose state</option>
                    {INDIAN_STATES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                  {tried && aErr.state && <span className="mt-1 block text-xs font-medium text-red-600">{aErr.state}</span>}
                </label>
                {customer && (
                  <label className="flex items-center gap-2 text-sm sm:col-span-2">
                    <input type="checkbox" checked={saveAddr} onChange={(e) => setSaveAddr(e.target.checked)} className="h-4 w-4 accent-aura-emerald" />
                    Save this address to my account
                  </label>
                )}
              </div>
            )}

            {/* optional: GST invoice in a business name / different billing address */}
            <div className="mt-4 border-t border-aura-line pt-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-aura-ink">
                <input type="checkbox" checked={bizOpen} onChange={(e) => setBizOpen(e.target.checked)} className="h-4 w-4 accent-aura-emerald" />
                Add GSTIN or a different billing address (optional)
              </label>
              {bizOpen && (
                <div className="mt-3 space-y-3">
                  <div data-invalid={tried && !!gstErr}>
                    <TextField label="Business GSTIN (optional)" value={gstin} onChange={(v) => setGstin(v.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 15))} error={tried ? gstErr : ""} />
                    <p className="mt-1 text-xs text-aura-muted">Your GST invoice will show this GSTIN so you can claim input tax credit.</p>
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={diffBill} onChange={(e) => setDiffBill(e.target.checked)} className="h-4 w-4 accent-aura-emerald" />
                    Billing address is different from the delivery address
                  </label>
                  {diffBill && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <TextField label="Name / company name" value={billing.name} onChange={(v) => setBilling({ ...billing, name: v })} error={tried ? bErr.name : ""} autoComplete="billing name" />
                      <TextField
                        label="Phone"
                        value={billing.phone}
                        onChange={(v) => setBilling({ ...billing, phone: v.replace(/[^\d+ ]/g, "").slice(0, 14) })}
                        error={tried ? bErr.phone : ""}
                        inputMode="tel"
                        prefix="+91"
                        autoComplete="billing tel"
                      />
                      <TextField
                        label="Building, street"
                        value={billing.line1}
                        onChange={(v) => setBilling({ ...billing, line1: v })}
                        error={tried ? bErr.line1 : ""}
                        className="sm:col-span-2"
                        autoComplete="billing address-line1"
                      />
                      <TextField label="Area (optional)" value={billing.line2} onChange={(v) => setBilling({ ...billing, line2: v })} autoComplete="billing address-line2" />
                      <TextField
                        label="Pincode"
                        value={billing.pincode}
                        onChange={(v) => setBilling({ ...billing, pincode: v.replace(/\D/g, "").slice(0, 6) })}
                        error={tried ? bErr.pincode : ""}
                        inputMode="numeric"
                        autoComplete="billing postal-code"
                      />
                      <TextField label="City / town" value={billing.city} onChange={(v) => setBilling({ ...billing, city: v })} error={tried ? bErr.city : ""} autoComplete="billing address-level2" />
                      <label className="block" data-invalid={tried && !!bErr.state}>
                        <span className="mb-1 block text-sm font-medium text-aura-ink">State</span>
                        <select
                          value={billing.state}
                          onChange={(e) => setBilling({ ...billing, state: e.target.value })}
                          autoComplete="billing address-level1"
                          className={`h-12 w-full rounded-lg border bg-white px-3 text-[16px] outline-none focus:border-aura-emerald ${tried && bErr.state ? "border-red-500" : "border-black/15"}`}
                        >
                          <option value="">Choose state</option>
                          {INDIAN_STATES.map((st) => (
                            <option key={st}>{st}</option>
                          ))}
                        </select>
                        {tried && bErr.state && <span className="mt-1 block text-xs font-medium text-red-600">{bErr.state}</span>}
                      </label>
                    </div>
                  )}
                </div>
              )}
            </div>
          </Step>

          {/* 3. summary */}
          <Step n={3} title={`Order summary (${quote.itemCount} item${quote.itemCount === 1 ? "" : "s"})`}>
            <ul className="divide-y divide-aura-line">
              {quote.lines.map((l) => (
                <li key={l.key} className="flex gap-3 py-2.5">
                  <SmartImage src={l.image} alt="" category={l.category} className="h-16 w-16 shrink-0 rounded-md" />
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="line-clamp-1 font-medium text-aura-ink">{l.title}</p>
                    <p className="text-xs text-aura-muted">
                      {l.variantLabel ? `${l.variantLabel} · ` : ""}Qty {l.qty}
                    </p>
                    {l.problem && <p className="text-xs font-semibold text-red-600">{l.problem}</p>}
                  </div>
                  <p className="text-sm font-bold text-aura-ink">{formatPrice(l.price * l.qty)}</p>
                </li>
              ))}
            </ul>
            <Link href="/cart" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-aura-emerald hover:underline">
              <Pencil className="h-3.5 w-3.5" /> Edit bag
            </Link>
          </Step>

          {/* 4. payment */}
          <Step n={4} title="Payment">
            <div className="space-y-2">
              <PayOption
                on={payment === "razorpay"}
                disabled={!razorpay.available}
                onClick={() => setPayment("razorpay")}
                icon={<CreditCard className="h-5 w-5" />}
                title="UPI, cards, net banking & wallets"
                note={razorpay.available ? `Secure payment by Razorpay${razorpay.test ? " (test mode)" : ""}` : "Online payment isn't set up yet"}
              />
              <PayOption
                on={payment === "cod"}
                disabled={!quote.codAvailable}
                onClick={() => setPayment("cod")}
                icon={<Banknote className="h-5 w-5" />}
                title="Cash on Delivery"
                note={
                  !storefront.settings.codEnabled
                    ? "Not available"
                    : quote.codBlockedBy?.length
                      ? `Not available for ${quote.codBlockedBy.length === 1 ? quote.codBlockedBy[0] : `${quote.codBlockedBy.length} items in your bag`}`
                      : !quote.codAvailable
                        ? `Not available for orders above ${formatPrice(storefront.settings.codMaxOrder)}`
                      : storefront.settings.codFee
                        ? `${formatPrice(storefront.settings.codFee)} handling fee`
                        : "Pay in cash or UPI when it arrives"
                }
              />
            </div>
          </Step>
        </div>

        <aside className="space-y-3 lg:sticky lg:top-[160px] lg:self-start">
          <PriceDetails quote={quote} loading={loading} />
          {error && (
            <p className="rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">
              {error}{" "}
              {error.includes("bag") && (
                <Link href="/cart" className="font-bold underline">
                  Go to bag
                </Link>
              )}
            </p>
          )}
          <button
            onClick={place}
            disabled={busy || loading}
            className="hidden h-12 w-full items-center justify-center gap-2 rounded-lg bg-aura-terracotta text-[15px] font-bold text-white shadow-lg shadow-aura-terracotta/25 transition hover:bg-aura-terracotta-dark disabled:opacity-60 lg:flex"
          >
            {busy && <LoaderCircle className="h-5 w-5 animate-spin" />}
            {payment === "cod" ? `Place order · ${formatPrice(quote.total)}` : `Pay ${formatPrice(quote.total)}`}
          </button>
          <p className="flex items-center justify-center gap-1.5 text-xs text-aura-muted">
            <ShieldCheck className="h-4 w-4" /> Your details are encrypted and secure
          </p>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-aura-line bg-white px-4 py-2.5 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] lg:hidden">
        {error && <p className="mb-2 text-xs font-semibold text-red-600">{error}</p>}
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-aura-muted">Total</p>
            <p className="text-lg font-extrabold text-aura-ink">{formatPrice(quote.total)}</p>
          </div>
          <button
            onClick={place}
            disabled={busy || loading}
            className="flex h-12 items-center gap-2 rounded-lg bg-aura-terracotta px-6 text-[15px] font-bold text-white disabled:opacity-60"
          >
            {busy && <LoaderCircle className="h-4 w-4 animate-spin" />}
            {payment === "cod" ? "Place order" : "Pay now"}
          </button>
        </div>
      </div>
    </main>
  );
}

function Step({ n, title, done, children }: { n: number; title: string; done?: boolean; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-aura-line bg-white">
      <h2 className="flex items-center gap-3 border-b border-aura-line px-4 py-3 text-sm font-bold uppercase tracking-wide text-aura-ink">
        <span className={`grid h-6 w-6 place-items-center rounded-full text-xs ${done ? "bg-aura-emerald text-white" : "bg-aura-sage text-aura-emerald"}`}>
          {done ? <Check className="h-3.5 w-3.5" /> : n}
        </span>
        {title}
      </h2>
      <div className="p-4">{children}</div>
    </section>
  );
}

function TextField({
  label,
  value,
  onChange,
  error,
  className = "",
  prefix,
  ...rest
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  className?: string;
  prefix?: string;
  autoComplete?: string;
  inputMode?: "text" | "tel" | "email" | "numeric";
}) {
  return (
    <label className={`block ${className}`} data-invalid={!!error}>
      <span className="mb-1 block text-sm font-medium text-aura-ink">{label}</span>
      <span className={`flex h-12 items-center rounded-lg border bg-white focus-within:border-aura-emerald ${error ? "border-red-500" : "border-black/15"}`}>
        {prefix && <span className="pl-3 text-[15px] text-aura-muted">{prefix}</span>}
        <input value={value} onChange={(e) => onChange(e.target.value)} className="h-full min-w-0 flex-1 rounded-lg bg-transparent px-3 text-[16px] outline-none" {...rest} />
      </span>
      {error && <span className="mt-1 block text-xs font-medium text-red-600">{error}</span>}
    </label>
  );
}

function PayOption({ on, disabled, onClick, icon, title, note }: { on: boolean; disabled?: boolean; onClick: () => void; icon: ReactNode; title: string; note: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      role="radio"
      aria-checked={on}
      className={`flex w-full items-center gap-3 rounded-lg border p-3.5 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
        on ? "border-aura-emerald bg-aura-sage/40" : "border-aura-line hover:border-aura-emerald/40"
      }`}
    >
      <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${on ? "border-aura-emerald" : "border-black/25"}`}>
        {on && <span className="h-2.5 w-2.5 rounded-full bg-aura-emerald" />}
      </span>
      <span className="text-aura-emerald">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-aura-ink">{title}</span>
        <span className="block text-xs text-aura-muted">{note}</span>
      </span>
    </button>
  );
}
