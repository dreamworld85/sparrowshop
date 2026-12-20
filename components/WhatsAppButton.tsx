import { brand } from "@/data/products";

/** wa.me link for the support number, e.g. "+91 94951 26132" → https://wa.me/919495126132 */
export function whatsappLink(text?: string) {
  const num = brand.whatsapp.replace(/\D/g, "");
  return `https://wa.me/${num}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M16.04 3C8.86 3 3.03 8.82 3.03 16c0 2.3.6 4.54 1.75 6.52L3 29l6.65-1.74A12.95 12.95 0 0 0 16.04 29C23.2 29 29 23.18 29 16S23.2 3 16.04 3Zm0 23.8c-1.98 0-3.92-.53-5.62-1.54l-.4-.24-3.95 1.03 1.05-3.85-.26-.4A10.76 10.76 0 0 1 5.2 16c0-5.97 4.86-10.82 10.84-10.82 5.97 0 10.8 4.85 10.8 10.82 0 5.97-4.83 10.8-10.8 10.8Zm5.93-8.1c-.33-.16-1.93-.95-2.23-1.06-.3-.11-.52-.16-.73.17-.22.32-.84 1.05-1.03 1.27-.19.22-.38.24-.7.08-.33-.16-1.38-.51-2.62-1.62-.97-.86-1.62-1.93-1.81-2.25-.19-.33-.02-.5.14-.66.15-.15.33-.38.49-.57.16-.19.22-.33.33-.54.11-.22.05-.41-.03-.57-.08-.16-.73-1.76-1-2.41-.26-.63-.53-.55-.73-.56h-.62c-.22 0-.57.08-.87.41-.3.33-1.14 1.11-1.14 2.71s1.17 3.15 1.33 3.36c.16.22 2.3 3.5 5.56 4.91.78.34 1.39.54 1.86.69.78.25 1.49.21 2.05.13.63-.09 1.93-.79 2.2-1.55.27-.76.27-1.41.19-1.55-.08-.14-.3-.22-.62-.38Z" />
    </svg>
  );
}

/** Floating green WhatsApp chat button, bottom-right on every shop page */
export default function WhatsAppButton() {
  return (
    <a
      href={whatsappLink("Hi, I need help with my order")}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Chat with us on WhatsApp ${brand.whatsapp}`}
      title="Chat on WhatsApp"
      className="group fixed bottom-20 right-4 z-[45] flex items-center gap-2 rounded-full bg-[#25d366] p-3.5 text-white shadow-[0_6px_20px_rgba(37,211,102,0.45)] transition hover:bg-[#1ebe5b] lg:bottom-6 lg:right-6"
    >
      <WhatsAppIcon className="h-7 w-7" />
      <span className="hidden pr-1 text-sm font-semibold lg:inline">Chat with us</span>
    </a>
  );
}
