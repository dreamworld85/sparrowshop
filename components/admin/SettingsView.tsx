"use client";

import { CircleCheck, TriangleAlert } from "lucide-react";
import { useAdmin } from "@/components/admin/AdminContext";
import { Field, Toggle, inputCls } from "@/components/admin/ui";
import { formatPrice, type Settings } from "@/data/products";
import { OrderEmailSettings, SignInSettings } from "@/components/admin/ServicesSettings";
import SellerSettings from "@/components/admin/SellerSettings";

export default function SettingsView() {
  const { content, update, razorpay } = useAdmin();
  const s = content.settings;
  const set = (patch: Partial<Settings>) => update((d) => Object.assign(d.settings, patch));
  const n = (v: string) => (v === "" ? 0 : Number(v));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-aura-ink">Settings &amp; payments</h1>
        <p className="text-sm text-aura-muted">Seller &amp; GST details, delivery charges, Cash on Delivery, online payments, order emails and sign-in options.</p>
      </div>

      <SellerSettings />

      <section className="rounded-lg border border-black/5 bg-white p-5">
        <h2 className="mb-4 font-bold text-aura-ink">Delivery</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Delivery charge in Kerala (₹)" hint="Pincodes 670xxx–695xxx. Charged when the order is below the free-delivery amount.">
            <input className={inputCls} type="number" min={0} value={s.shippingFeeKerala} onChange={(e) => set({ shippingFeeKerala: n(e.target.value) })} />
          </Field>
          <Field label="Delivery charge outside Kerala (₹)" hint="Rest of India. Also shown before the shopper enters a pincode.">
            <input className={inputCls} type="number" min={0} value={s.shippingFee} onChange={(e) => set({ shippingFee: n(e.target.value) })} />
          </Field>
          <Field label="Free delivery above (₹)" hint="Applies in Kerala and outside. 0 = always free">
            <input className={inputCls} type="number" min={0} value={s.freeShippingAbove} onChange={(e) => set({ freeShippingAbove: n(e.target.value) })} />
          </Field>
          <Field label="Max quantity per item" hint="Per product option, per order">
            <input className={inputCls} type="number" min={1} max={99} value={s.maxQtyPerItem} onChange={(e) => set({ maxQtyPerItem: Math.max(1, n(e.target.value)) })} />
          </Field>
          <Field label="Delivery in (days, from)">
            <input className={inputCls} type="number" min={0} value={s.deliveryDaysMin} onChange={(e) => set({ deliveryDaysMin: n(e.target.value) })} />
          </Field>
          <Field label="Delivery in (days, to)">
            <input className={inputCls} type="number" min={0} value={s.deliveryDaysMax} onChange={(e) => set({ deliveryDaysMax: n(e.target.value) })} />
          </Field>
          <Field label="Return window (days)" hint="0 hides the returns line">
            <input className={inputCls} type="number" min={0} value={s.returnDays} onChange={(e) => set({ returnDays: n(e.target.value) })} />
          </Field>
        </div>
      </section>

      <section className="rounded-lg border border-black/5 bg-white p-5">
        <h2 className="font-bold text-aura-ink">Product page</h2>
        <p className="mb-4 text-sm text-aura-muted">Show or hide these boxes under the Add to bag / Buy now buttons on every product page.</p>
        <div className="divide-y divide-black/5">
          <div className="flex items-center justify-between gap-4 py-3">
            <div>
              <p className="text-sm font-semibold text-aura-ink">Available offers</p>
              <p className="text-xs text-aura-muted">Coupon codes shoppers can copy. Shown only when there are active coupons.</p>
            </div>
            <Toggle label="Available offers box" checked={s.showOffersBox} onChange={(v) => set({ showOffersBox: v })} onLabel="Shown" offLabel="Hidden" />
          </div>
          <div className="flex items-center justify-between gap-4 py-3">
            <div>
              <p className="text-sm font-semibold text-aura-ink">Delivery</p>
              <p className="text-xs text-aura-muted">Pincode check, delivery date and charge, Cash on Delivery and returns lines.</p>
            </div>
            <Toggle label="Delivery box" checked={s.showDeliveryBox} onChange={(v) => set({ showDeliveryBox: v })} onLabel="Shown" offLabel="Hidden" />
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-black/5 bg-white p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-bold text-aura-ink">Cash on Delivery</h2>
          <Toggle label="Cash on Delivery" checked={s.codEnabled} onChange={(v) => set({ codEnabled: v })} onLabel="On" offLabel="Off" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="COD handling fee (₹)" hint="0 = no fee">
            <input className={inputCls} type="number" min={0} value={s.codFee} onChange={(e) => set({ codFee: n(e.target.value) })} disabled={!s.codEnabled} />
          </Field>
          <Field label="Hide COD above (₹)" hint={s.codMaxOrder ? `Orders over ${formatPrice(s.codMaxOrder)} must pay online` : "0 = no limit"}>
            <input className={inputCls} type="number" min={0} value={s.codMaxOrder} onChange={(e) => set({ codMaxOrder: n(e.target.value) })} disabled={!s.codEnabled} />
          </Field>
        </div>
      </section>

      <section className="rounded-lg border border-black/5 bg-white p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-bold text-aura-ink">Online payments (Razorpay)</h2>
          <Toggle label="Online payments" checked={s.razorpayEnabled} onChange={(v) => set({ razorpayEnabled: v })} onLabel="On" offLabel="Off" />
        </div>
        {razorpay.configured ? (
          <p className="flex items-center gap-2 rounded-lg bg-aura-sage px-4 py-3 text-sm text-aura-emerald">
            <CircleCheck className="h-4 w-4 shrink-0" />
            Connected in <b>{razorpay.test ? "test mode" : "live mode"}</b>.{" "}
            {razorpay.test && "Payments are simulated: use Razorpay's test cards or UPI id success@razorpay."}
          </p>
        ) : (
          <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            Not connected yet, so shoppers only see Cash on Delivery.
          </p>
        )}
        {!razorpay.webhook && razorpay.configured && (
          <p className="mt-2 text-xs text-aura-muted">Recommended: add a webhook too (step 4 below) so payments confirm even if the shopper closes the window.</p>
        )}
        <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-sm leading-6 text-aura-ink/85">
          <li>
            Create an account at <b>dashboard.razorpay.com</b> and open <b>Account &amp; Settings → API Keys</b>.
          </li>
          <li>Generate a key. Test keys start with rzp_test_, live keys (after KYC) with rzp_live_.</li>
          <li>
            Add them to the <code>.env.local</code> file in the project folder and restart the site:
            <pre className="mt-1.5 overflow-x-auto rounded-md bg-aura-canvas p-3 text-xs">{`RAZORPAY_KEY_ID=rzp_test_xxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxx`}</pre>
          </li>
          <li>
            Optional, once the site is online: in Razorpay add a webhook to <code>https://your-domain/api/razorpay/webhook</code> for <b>payment.captured</b> and{" "}
            <b>order.paid</b>, and put its secret in <code>RAZORPAY_WEBHOOK_SECRET</code>.
          </li>
        </ol>
      </section>

      <OrderEmailSettings />
      <SignInSettings />
    </div>
  );
}
