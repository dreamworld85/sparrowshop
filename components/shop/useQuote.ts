"use client";

import { useEffect, useMemo, useState } from "react";
import { useStore } from "@/context/StoreContext";
import { computeQuote, type PaymentMethod, type Quote } from "@/data/orders";

export const COUPON_KEY = "aura_coupon_v1";

export const loadCoupon = () => {
  try {
    return sessionStorage.getItem(COUPON_KEY) ?? "";
  } catch {
    return "";
  }
};
export const saveCoupon = (code: string) => {
  try {
    if (code) sessionStorage.setItem(COUPON_KEY, code);
    else sessionStorage.removeItem(COUPON_KEY);
  } catch {
    /* ignore */
  }
};

/**
 * Bag totals. Shows an instant estimate from the data already in the page,
 * then replaces it with the server's answer (which also checks coupons and live stock).
 */
export function useQuote(coupon: string, payment?: PaymentMethod, pincodeOverride?: string) {
  const { cart, cartReady, storefront, pincode: savedPin } = useStore();
  // the checkout address pincode wins over the one picked in the top bar
  const pincode = pincodeOverride && /^[1-9]\d{5}$/.test(pincodeOverride) ? pincodeOverride : savedPin;
  const local = useMemo(() => computeQuote(storefront.products, storefront.settings, cart, { payment, pincode }), [cart, storefront, payment, pincode]);
  const [server, setServer] = useState<{ q: Quote; sig: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const sig = JSON.stringify([cart, coupon, payment, pincode]);

  useEffect(() => {
    if (!cartReady) return;
    if (!cart.length) {
      setServer(null);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    const t = window.setTimeout(async () => {
      try {
        const r = await fetch("/api/quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lines: cart, coupon, payment, pincode }),
          signal: ctrl.signal,
        });
        if (r.ok) setServer({ q: (await r.json()) as Quote, sig });
      } catch {
        /* offline / aborted: keep the estimate */
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 200);
    return () => {
      ctrl.abort();
      window.clearTimeout(t);
    };
  }, [sig, cartReady, cart, coupon, payment, pincode]);

  const quote = server && server.sig === sig ? server.q : server?.q && coupon ? { ...local, coupon: server.q.coupon, couponError: server.q.couponError } : local;
  return { quote, loading, confirmed: !!server && server.sig === sig, pincode };
}
