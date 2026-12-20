"use client";

import { useEffect, useState, type FormEvent } from "react";
import { MapPin } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { regionForPincode, regionName } from "@/data/products";

/**
 * "Deliver to 682001 · Kerala — Change". The pincode is remembered for the whole
 * shop, so the bag, product pages and top bar all show the right delivery charge.
 */
export default function PincodeBox({ compact = false, onApplied }: { compact?: boolean; onApplied?: (pin: string) => void }) {
  const { pincode, setPincode } = useStore();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  useEffect(() => setDraft(pincode), [pincode]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!regionForPincode(draft)) return setError("Enter a valid 6-digit pincode");
    setError("");
    setPincode(draft);
    setEditing(false);
    onApplied?.(draft);
  };

  if (pincode && !editing)
    return (
      <p className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-aura-ink ${compact ? "" : "py-0.5"}`}>
        <MapPin className="h-4 w-4 shrink-0 text-aura-terracotta" />
        Deliver to <b>{pincode}</b>
        <span className="text-aura-muted">· {regionName(regionForPincode(pincode))}</span>
        <button type="button" onClick={() => setEditing(true)} className="font-semibold text-aura-emerald hover:underline">
          Change
        </button>
      </p>
    );

  return (
    <form onSubmit={submit}>
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value.replace(/\D/g, "").slice(0, 6))}
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="Enter delivery pincode"
          aria-label="Delivery pincode"
          className="h-10 min-w-0 flex-1 rounded-lg border border-black/15 px-3 text-[15px] outline-none focus:border-aura-emerald"
        />
        <button className="h-10 rounded-lg bg-aura-emerald px-4 text-sm font-bold text-white hover:bg-aura-deep">Check</button>
      </div>
      {error ? <p className="mt-1 text-xs font-medium text-red-600">{error}</p> : <p className="mt-1 text-xs text-aura-muted">to see the delivery charge for your area</p>}
    </form>
  );
}
