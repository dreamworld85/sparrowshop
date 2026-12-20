"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Headphones, Leaf, Mail, Phone, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import Logo, { logoFor } from "@/components/Logo";
import { useStore } from "@/context/StoreContext";
import { brand, topCategories } from "@/data/products";
import Link from "next/link";
import { WhatsAppIcon, whatsappLink } from "@/components/WhatsAppButton";

const perks = [
  { icon: Truck, title: "Fast delivery", text: "Across India, tracked end to end" },
  { icon: RotateCcw, title: "Easy returns", text: "Doorstep pickup on eligible items" },
  { icon: ShieldCheck, title: "Secure payments", text: "UPI, cards, wallets & COD" },
  { icon: Leaf, title: "Thoughtfully made", text: "Clean formulas, natural fibres" },
];

const support = [
  { label: "Track your order", href: "/track" },
  { label: "My account", href: "/account" },
  { label: "Shipping policy", href: "/policies/shipping-policy" },
  { label: "Returns & refunds", href: "/policies/returns-refunds" },
  { label: "Privacy policy", href: "/policies/privacy-policy" },
];
const payments = ["UPI", "Visa", "Mastercard", "RuPay", "Paytm", "Net Banking", "COD"];

export default function Footer() {
  const { storefront, notify } = useStore();
  const [email, setEmail] = useState("");

  const subscribe = (e: FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return notify("Please enter a valid email");
    notify("You're on the list!", "Watch your inbox for 10% off your first order.");
    setEmail("");
  };

  return (
    <footer id="footer" className="mt-14 bg-aura-footer text-white/75">
      {/* Perks strip */}
      <div className="border-b border-white/10">
        <div className="mx-auto grid max-w-[1320px] grid-cols-2 gap-6 px-4 py-8 lg:grid-cols-4 lg:px-6">
          {perks.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/5 text-[#ffd60a]">
                <Icon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-white">{title}</p>
                <p className="text-xs text-white/55">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mx-auto grid max-w-[1320px] gap-10 px-4 py-12 lg:grid-cols-[1.4fr_1fr_1fr] lg:px-6">
        <div className="max-w-sm">
          <Logo {...logoFor(storefront.appearance, "footer")} />
          <p className="mt-4 text-sm leading-6">
            {storefront.appearance.logoText} is a direct-to-consumer lifestyle brand making skincare, home decor, bags and everyday essentials that
            feel good to live with — designed in India, priced honestly.
          </p>
          <form onSubmit={subscribe} className="mt-5 flex gap-2">
            <label htmlFor="newsletter" className="sr-only">
              Email address
            </label>
            <input
              id="newsletter"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your email for 10% off"
              className="h-11 min-w-0 flex-1 rounded-full border border-white/15 bg-white/5 px-4 text-sm text-white outline-none placeholder:text-white/40 focus:border-aura-terracotta"
            />
            <button className="h-11 rounded-full bg-aura-terracotta px-5 text-sm font-semibold text-white hover:bg-aura-terracotta-dark">
              Join
            </button>
          </form>
        </div>

        <FooterCol title="Shop">
          {topCategories(storefront.categories)
            .slice(0, 7)
            .map((c) => (
              <li key={c.id}>
                <Link href={`/products?category=${encodeURIComponent(c.id)}`} className="hover:text-[#ffd60a]">
                  {c.label}
                </Link>
              </li>
            ))}
        </FooterCol>

        <FooterCol title="Customer support">
          {support.map((l) => (
            <li key={l.label}>
              <Link href={l.href} className="hover:text-[#ffd60a]">
                {l.label}
              </Link>
            </li>
          ))}
          <li className="pt-2">
            <a href={`tel:${brand.supportPhone.replace(/\s/g, "")}`} className="flex items-center gap-2 text-white hover:text-[#ffd60a]">
              <Phone className="h-4 w-4 text-[#ffd60a]" /> {brand.supportPhone}
            </a>
          </li>
          <li>
            <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-white hover:text-[#ffd60a]">
              <WhatsAppIcon className="h-4 w-4 text-[#25d366]" /> WhatsApp {brand.whatsapp}
            </a>
          </li>
          <li className="flex items-center gap-2 text-white">
            <Mail className="h-4 w-4 text-[#ffd60a]" /> {brand.supportEmail}
          </li>
          <li className="flex items-center gap-2 text-white">
            <Headphones className="h-4 w-4 text-[#ffd60a]" /> Mon–Sat, 9am–8pm
          </li>
        </FooterCol>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-4 px-4 pb-24 pt-6 text-xs lg:pb-6 sm:flex-row sm:items-center sm:justify-between lg:px-6">
          <p>
            © {new Date().getFullYear()} {storefront.appearance.logoText}. All rights reserved. ·{" "}
            <Link href="/policies/privacy-policy" className="hover:text-white">Privacy</Link> ·{" "}
            <Link href="/policies/returns-refunds" className="hover:text-white">Returns</Link> ·{" "}
            <Link href="/policies/terms" className="hover:text-white">Terms</Link>
          </p>
          <ul className="flex flex-wrap gap-2" aria-label="Accepted payment methods">
            {payments.map((p) => (
              <li key={p} className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 font-semibold text-white/85">
                {p}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-4 text-sm font-semibold text-white">{title}</h3>
      <ul className="space-y-2.5 text-sm">{children}</ul>
    </div>
  );
}
