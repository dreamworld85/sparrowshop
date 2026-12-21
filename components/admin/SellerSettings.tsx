"use client";

import { useRef, useState } from "react";
import { ImagePlus, LoaderCircle, Trash2 } from "lucide-react";
import { useAdmin } from "@/components/admin/AdminContext";
import { Button, Field, inputCls, uploadImage } from "@/components/admin/ui";
import { INDIAN_STATES } from "@/data/products";
import { GST_RATES, GST_STATE_CODES, financialYear, formatInvoiceNo, gstinProblem, type SellerInfo } from "@/data/gst";

/** Admin → Settings → Seller & GST: business details printed on GST invoices and shipping labels */
export default function SellerSettings() {
  const { content, update } = useAdmin();
  const s = content.seller;
  const set = (patch: Partial<SellerInfo>) => update((d) => Object.assign(d.seller, patch));
  const sigInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const gstErr = gstinProblem(s.gstin, s.state);
  const example = formatInvoiceNo(s.invoicePrefix || "GS", financialYear(Date.now()), 1);

  const upload = async (file?: File | null) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return setError("Use a PNG, JPG or WebP image.");
    setError("");
    setBusy(true);
    try {
      set({ signature: await uploadImage(file) });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-lg border border-black/5 bg-white p-5">
      <h2 className="font-bold text-aura-ink">Seller &amp; GST</h2>
      <p className="mb-4 text-sm text-aura-muted">
        Printed on GST invoices and as the return address on shipping labels. Customers don&apos;t see these on the shop. Invoices already issued keep the details they
        were issued with.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Legal business name" hint="As on your GST certificate">
          <input className={inputCls} value={s.legalName} maxLength={120} onChange={(e) => set({ legalName: e.target.value })} placeholder="e.g. Green Sparrows Digital LLP" />
        </Field>
        <Field label="GSTIN" error={gstErr || undefined} hint={gstErr ? undefined : s.gstin ? `State code ${s.gstin.slice(0, 2)}` : "15 characters. Leave empty if you aren't registered yet."}>
          <input
            className={`${inputCls} font-mono uppercase ${gstErr ? "border-red-400" : ""}`}
            value={s.gstin}
            maxLength={15}
            onChange={(e) => set({ gstin: e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, "") })}
            placeholder="32ABCDE1234F1Z5"
          />
        </Field>
        <Field label="Address" hint="Building, street and area. Use new lines as you like." className="sm:col-span-2">
          <textarea className={`${inputCls} min-h-[72px]`} value={s.address} maxLength={300} onChange={(e) => set({ address: e.target.value })} />
        </Field>
        <Field label="City">
          <input className={inputCls} value={s.city} maxLength={60} onChange={(e) => set({ city: e.target.value })} />
        </Field>
        <div className="grid grid-cols-[1fr_120px] gap-3">
          <Field label="State" hint={`GST state code ${GST_STATE_CODES[s.state] ?? "—"}`}>
            <select className={inputCls} value={s.state} onChange={(e) => set({ state: e.target.value })}>
              {INDIAN_STATES.map((st) => (
                <option key={st}>{st}</option>
              ))}
            </select>
          </Field>
          <Field label="PIN code">
            <input className={inputCls} inputMode="numeric" maxLength={6} value={s.pincode} onChange={(e) => set({ pincode: e.target.value.replace(/\D/g, "") })} />
          </Field>
        </div>
        <Field label="Phone">
          <input className={inputCls} value={s.phone} maxLength={20} onChange={(e) => set({ phone: e.target.value })} placeholder="+91 94951 26132" />
        </Field>
        <Field label="Email">
          <input className={inputCls} type="email" value={s.email} maxLength={120} onChange={(e) => set({ email: e.target.value })} placeholder="eversell@greensparrows.com" />
        </Field>
      </div>

      <div className="mt-5 grid gap-4 border-t border-aura-line pt-5 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Invoice prefix" hint={`Next numbers look like ${example}. Numbers restart each April.`}>
          <input
            className={`${inputCls} font-mono uppercase`}
            value={s.invoicePrefix}
            maxLength={8}
            onChange={(e) => set({ invoicePrefix: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })}
          />
        </Field>
        <Field label="Default GST rate" hint="For products without their own rate. Prices include GST.">
          <select className={inputCls} value={s.defaultGstRate} onChange={(e) => set({ defaultGstRate: Number(e.target.value) })}>
            {GST_RATES.map((r) => (
              <option key={r} value={r}>
                {r}%
              </option>
            ))}
          </select>
        </Field>
        <Field label="Default HSN code" hint="For products without their own HSN">
          <input className={`${inputCls} font-mono`} inputMode="numeric" maxLength={8} value={s.defaultHsn} onChange={(e) => set({ defaultHsn: e.target.value.replace(/\D/g, "") })} />
        </Field>
        <Field label="GST on delivery & COD charges" hint={s.shippingTax === "highest" ? "Same rate as the highest-rated item in the order (the usual rule)" : undefined}>
          <select
            className={inputCls}
            value={s.shippingTax === "fixed" ? `fixed-${s.shippingGstRate}` : s.shippingTax}
            onChange={(e) => {
              const v = e.target.value;
              if (v.startsWith("fixed-")) set({ shippingTax: "fixed", shippingGstRate: Number(v.slice(6)) });
              else set({ shippingTax: v as SellerInfo["shippingTax"] });
            }}
          >
            <option value="highest">Same as items (highest rate)</option>
            {GST_RATES.filter((r) => r > 0).map((r) => (
              <option key={r} value={`fixed-${r}`}>
                Always {r}%
              </option>
            ))}
            <option value="none">No GST on charges</option>
          </select>
        </Field>
      </div>

      <div className="mt-5 border-t border-aura-line pt-5">
        <p className="text-sm font-semibold text-aura-ink">Signature</p>
        <p className="mb-3 text-xs text-aura-muted">Shown above &ldquo;Authorised signatory&rdquo; on invoices. A PNG with a transparent background looks best.</p>
        <div className="flex flex-wrap items-center gap-3">
          <div className="grid h-16 w-48 place-items-center rounded-lg border border-dashed border-black/15 bg-white">
            {busy ? (
              <LoaderCircle className="h-5 w-5 animate-spin text-aura-emerald" />
            ) : s.signature ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.signature} alt="Signature" className="max-h-14 max-w-[180px] object-contain" />
            ) : (
              <span className="text-xs text-aura-muted">No signature</span>
            )}
          </div>
          <Button variant="outline" onClick={() => sigInput.current?.click()} disabled={busy}>
            <ImagePlus className="h-4 w-4" /> {s.signature ? "Replace" : "Upload signature"}
          </Button>
          {s.signature && (
            <Button variant="danger" onClick={() => set({ signature: "" })}>
              <Trash2 className="h-4 w-4" /> Remove
            </Button>
          )}
          <input
            ref={sigInput}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              upload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
        {error && <p className="mt-2 text-xs font-medium text-red-600">{error}</p>}
      </div>
    </section>
  );
}
