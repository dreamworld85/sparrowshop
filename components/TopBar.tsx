"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ChevronDown, MapPin, Truck } from "lucide-react";
import Link from "next/link";
import { brand, deliveryLocations, formatPrice, regionFee, regionForPincode, regionName } from "@/data/products";
import { useStore } from "@/context/StoreContext";

export default function TopBar() {
  const { notify, storefront, customer, pincode, setPincode } = useStore();
  const freeAbove = storefront.settings.freeShippingAbove;
  const cityOf = (pin: string) => deliveryLocations.find((l) => l.pincode === pin)?.city;
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const applyPin = (e: FormEvent) => {
    e.preventDefault();
    if (!regionForPincode(pin)) {
      notify("Enter a valid 6-digit pincode");
      return;
    }
    choose(pin);
    setPin("");
  };
  const choose = (p: string) => {
    setPincode(p);
    setOpen(false);
    const region = regionForPincode(p);
    const fee = regionFee(storefront.settings, region);
    notify(
      "Delivery location updated",
      `${p} (${regionName(region)}): delivery ${fee ? formatPrice(fee) : "FREE"}${fee && freeAbove > 0 ? `, free above ${formatPrice(freeAbove)}` : ""}`
    );
  };

  return (
    <div className="bg-aura-night text-[13px] text-white/85">
      <div className="mx-auto flex h-9 max-w-[1320px] items-center justify-between gap-4 px-4 lg:px-6">
        <div ref={ref} className="relative">
          <button
            onClick={() => setOpen((o) => !o)}
            className="flex items-center gap-1.5 rounded-md py-1 transition hover:text-white"
            aria-expanded={open}
          >
            <MapPin className="h-3.5 w-3.5 text-[#ffd60a]" />
            <span className="hidden sm:inline">Deliver to:</span>
            <span className="font-semibold text-white">
              {pincode ? `${cityOf(pincode) ? `${cityOf(pincode)} ` : ""}${pincode}` : "Enter pincode"}
            </span>
            <ChevronDown className={`h-3.5 w-3.5 transition ${open ? "rotate-180" : ""}`} />
          </button>

          {open && (
            <div className="absolute left-0 top-full z-[60] mt-2 w-72 rounded-2xl border border-black/5 bg-white p-4 text-aura-ink shadow-2xl">
              <p className="text-sm font-semibold">Choose your delivery location</p>
              <form onSubmit={applyPin} className="mt-3 flex gap-2">
                <input
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  inputMode="numeric"
                  placeholder="Enter pincode"
                  className="h-10 min-w-0 flex-1 rounded-xl border border-black/10 px-3 text-sm outline-none focus:border-aura-emerald focus:ring-2 focus:ring-aura-emerald/20"
                />
                <button className="h-10 rounded-xl bg-aura-emerald px-4 text-sm font-semibold text-white hover:bg-aura-deep">
                  Apply
                </button>
              </form>
              <ul className="mt-3 space-y-1">
                {deliveryLocations.map((l) => (
                  <li key={l.pincode}>
                    <button
                      onClick={() => choose(l.pincode)}
                      className={`flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm hover:bg-aura-canvas ${
                        l.pincode === pincode ? "font-semibold text-aura-emerald" : ""
                      }`}
                    >
                      {l.city}
                      <span className="text-xs text-aura-muted">{l.pincode}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <p className="hidden items-center gap-2 truncate md:flex">
          <Truck className="h-4 w-4 text-[#ffd60a]" />
          {freeAbove > 0 ? `Free delivery on orders above ${formatPrice(freeAbove)}` : "Free delivery on every order"}
        </p>

        <nav className="flex items-center gap-3 whitespace-nowrap">
          {storefront.settings.sellerSignups && (
            <>
              <Link href="/sell" className="hidden hover:text-white lg:inline">Sell on {brand.name}</Link>
              <span className="hidden text-white/30 lg:inline">|</span>
            </>
          )}
          <Link href="/track" className="hidden hover:text-white sm:inline">Track Order</Link>
          <span className="hidden text-white/30 sm:inline">|</span>
          <a href="/#footer" className="hidden hover:text-white sm:inline">Help</a>
          <span className="hidden text-white/30 sm:inline">|</span>
          <Link href="/account" className="max-w-[9rem] truncate font-medium hover:text-white">{customer ? `Hi, ${customer.name.split(" ")[0]}` : "Login / Register"}</Link>
        </nav>
      </div>
    </div>
  );
}
