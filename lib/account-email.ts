import { readContent } from "@/lib/content";
import { sendMail } from "@/lib/mailer";
import { absImage, esc, siteUrl } from "@/lib/order-email";
import { brand } from "@/data/products";
import { EMAIL_RE, type Customer } from "@/data/orders";

export type SignInMethod = "email" | "google" | "facebook" | "phone";
const METHOD_LABEL: Record<SignInMethod, string> = {
  email: "email and password",
  google: "Google",
  facebook: "Facebook",
  phone: "mobile number (SMS code)",
};

/** "Chrome on Windows" from the browser's user-agent header */
export function describeDevice(ua: string | null | undefined) {
  const u = ua ?? "";
  const browser = /Edg\//.test(u)
    ? "Edge"
    : /OPR\/|Opera/.test(u)
      ? "Opera"
      : /SamsungBrowser/.test(u)
        ? "Samsung Internet"
        : /Chrome\//.test(u)
          ? "Chrome"
          : /Firefox\//.test(u)
            ? "Firefox"
            : /Safari\//.test(u)
              ? "Safari"
              : "a browser";
  const os = /Android/.test(u)
    ? "Android"
    : /iPhone|iPad|iPod/.test(u)
      ? "iPhone / iPad"
      : /Windows/.test(u)
        ? "Windows"
        : /Mac OS X|Macintosh/.test(u)
          ? "Mac"
          : /Linux/.test(u)
            ? "Linux"
            : "";
  return os ? `${browser} on ${os}` : browser;
}

type Kind = "welcome" | "signin";

function layout(opts: { title: string; preheader: string; body: string; button?: { label: string; href: string }; store: string; tagline: string; logo: string; colors: { header: string; footer: string; text: string; offer: string } }) {
  const font = "font-family:'Plus Jakarta Sans',Segoe UI,Helvetica,Arial,sans-serif";
  const base = siteUrl();
  const c = opts.colors;
  const store = esc(opts.store);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(opts.title)}</title></head>
<body style="margin:0;padding:0;background:#f1eff7">
<div style="display:none;max-height:0;overflow:hidden">${esc(opts.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1eff7"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
  <tr><td style="background:${c.header};padding:18px 28px">${
    opts.logo
      ? `<img src="${esc(opts.logo)}" height="36" alt="${store}" style="display:block;height:36px">`
      : `<span style="${font};font-size:20px;font-weight:800;letter-spacing:2px;color:#ffffff">${store}</span>`
  }</td></tr>
  <tr><td style="padding:30px 28px 10px;${font};color:#4c4860;font-size:14px;line-height:22px">
    <h1 style="margin:0 0 12px;font-size:22px;line-height:30px;color:${c.text}">${esc(opts.title)}</h1>
    ${opts.body}
  </td></tr>
  ${
    opts.button
      ? `<tr><td align="center" style="padding:14px 28px 30px"><a href="${esc(opts.button.href)}" style="${font};display:inline-block;background:${c.offer};color:#ffffff;text-decoration:none;font-size:15px;font-weight:700;padding:14px 28px;border-radius:10px">${esc(opts.button.label)}</a></td></tr>`
      : `<tr><td style="padding:0 0 20px"></td></tr>`
  }
  <tr><td style="background:${c.footer};padding:18px 28px;${font};font-size:12px;line-height:19px;color:rgba(255,255,255,.75)">
    Questions? Write to <a href="mailto:${brand.supportEmail}" style="color:#ffffff">${brand.supportEmail}</a> or call ${brand.supportPhone}.<br>
    <a href="${base}/policies/privacy-policy" style="color:#ffffff">Privacy</a> · <a href="${base}/policies/terms" style="color:#ffffff">Terms</a><br>
    © ${new Date().getFullYear()} ${store}${opts.tagline ? ` · ${esc(opts.tagline)}` : ""}
  </td></tr>
</table></td></tr></table></body></html>`;
}

/**
 * Welcome email for a new account, or a "new sign-in" notice for an existing one.
 * Runs in the background and never throws: email trouble must not block signing in.
 */
export async function notifyAccount(kind: Kind, customer: Pick<Customer, "name" | "email">, method: SignInMethod, userAgent?: string | null) {
  try {
    const to = customer.email?.trim();
    if (!to || !EMAIL_RE.test(to)) return;
    const { appearance: a, settings } = await readContent();
    if (kind === "welcome" ? !settings.welcomeEmails : !settings.signInAlerts) return;

    const store = a.logoText || brand.name;
    const first = esc((customer.name || "there").split(" ")[0]);
    const base = siteUrl();
    const colors = { header: a.colors.header, footer: a.colors.footer, text: a.colors.text, offer: a.colors.offer };
    const logo = absImage(a.headerLogo, base);
    const when = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

    const mail =
      kind === "welcome"
        ? {
            subject: `Welcome to ${store}, ${(customer.name || "").split(" ")[0] || "there"}!`,
            html: layout({
              title: `Welcome to ${store} 🎉`,
              preheader: "Your account is ready. Save addresses, track orders and check out faster.",
              body: `<p style="margin:0 0 12px">Hi ${first}, thanks for creating an account with us using ${esc(METHOD_LABEL[method])}.</p>
<p style="margin:0 0 6px">With your account you can:</p>
<ul style="margin:0 0 4px;padding-left:20px"><li>Track every order and get delivery updates by email</li><li>Save addresses for one-tap checkout</li><li>Keep a wishlist of things you love</li></ul>`,
              button: { label: "Start shopping", href: `${base}/` },
              store,
              tagline: a.logoTagline,
              logo,
              colors,
            }),
            text: `Welcome to ${store}!\n\nHi ${customer.name || "there"}, your account is ready. Shop now: ${base}/`,
          }
        : {
            subject: `New sign-in to your ${store} account`,
            html: layout({
              title: "New sign-in to your account",
              preheader: `Signed in with ${METHOD_LABEL[method]} on ${when}.`,
              body: `<p style="margin:0 0 12px">Hi ${first}, your ${esc(store)} account was just signed in to.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;background:#faf9fd;border-radius:12px"><tr><td style="padding:14px 16px;font-size:13px;line-height:22px">
<b>When:</b> ${esc(when)} (IST)<br><b>How:</b> ${esc(METHOD_LABEL[method])}<br><b>Device:</b> ${esc(describeDevice(userAgent))}
</td></tr></table>
<p style="margin:14px 0 0">If this was you, there's nothing to do. If it wasn't, contact us right away at <a href="mailto:${brand.supportEmail}">${brand.supportEmail}</a>.</p>`,
              button: { label: "Go to my account", href: `${base}/account` },
              store,
              tagline: a.logoTagline,
              logo,
              colors,
            }),
            text: `New sign-in to your ${store} account\n\nWhen: ${when} (IST)\nHow: ${METHOD_LABEL[method]}\nDevice: ${describeDevice(userAgent)}\n\nIf this wasn't you, contact ${brand.supportEmail}.`,
          };
    const res = await sendMail({ to, ...mail, tag: kind });
    if (!res.ok) console.error(`[email] ${kind} email to ${to} failed: ${res.error}`);
  } catch (e) {
    console.error("[email] account email failed", e);
  }
}
