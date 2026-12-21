"use client";

import { useEffect } from "react";

/** Toolbar above the printable pages (hidden when printing). Opens the print dialog by itself when autoPrint is on. */
export default function PrintBar({ title, autoPrint, links = [] }: { title: string; autoPrint?: boolean; links?: { label: string; href: string }[] }) {
  useEffect(() => {
    if (!autoPrint) return;
    // wait for images (logo, signature) so they appear in the PDF
    const go = () => setTimeout(() => window.print(), 300);
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true });
  }, [autoPrint]);
  return (
    <div className="print-bar">
      <span>{title}</span>
      <button type="button" onClick={() => window.print()}>
        Print / Save as PDF
      </button>
      {links.map((l) => (
        <a key={l.href} href={l.href} className="ghost">
          {l.label}
        </a>
      ))}
    </div>
  );
}
