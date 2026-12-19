"use client";

import { useState, type ReactNode } from "react";
import { CircleCheck, ExternalLink, LoaderCircle, Mail, Send, TriangleAlert } from "lucide-react";
import { useAdmin } from "@/components/admin/AdminContext";
import { Toggle, inputCls } from "@/components/admin/ui";

const STATUSES = [
  ["placed", "Order placed"],
  ["confirmed", "Confirmed"],
  ["packed", "Packed"],
  ["shipped", "Shipped"],
  ["delivered", "Delivered"],
  ["cancelled", "Cancelled"],
] as const;

const Ok = ({ children }: { children: ReactNode }) => (
  <p className="flex items-start gap-2 rounded-lg bg-aura-sage px-4 py-3 text-sm text-aura-emerald">
    <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" />
    <span>{children}</span>
  </p>
);
const Warn = ({ children }: { children: ReactNode }) => (
  <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
    <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
    <span>{children}</span>
  </p>
);
const Env = ({ children }: { children: string }) => <pre className="mt-1.5 overflow-x-auto rounded-md bg-aura-canvas p-3 text-xs">{children}</pre>;

export function OrderEmailSettings() {
  const { content, update, services, notify } = useAdmin();
  const on = content.settings.orderEmails;
  const [to, setTo] = useState("");
  const [status, setStatus] = useState<string>("shipped");
  const [busy, setBusy] = useState(false);

  const sendTest = async () => {
    setBusy(true);
    const r = await fetch("/api/admin/email-test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ to, status }) }).catch(() => null);
    const d = ((await r?.json().catch(() => ({}))) ?? {}) as { error?: string; via?: string; file?: string };
    setBusy(false);
    if (!r?.ok) return notify(d.error || "Couldn't send the test email.");
    notify(d.via === "smtp" ? `Test email sent to ${to}` : "Email sending isn't set up, so the test was saved in content/outbox instead");
  };

  return (
    <section className="rounded-lg border border-black/5 bg-white p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-bold text-aura-ink">
          <Mail className="h-4 w-4 text-aura-emerald" /> Emails to customers
        </h2>
        <Toggle label="Order emails" checked={on} onChange={(v) => update((d) => void (d.settings.orderEmails = v))} onLabel="On" offLabel="Off" />
      </div>
      <p className="mb-3 text-sm text-aura-muted">
        Customers get an email with product photos, prices and delivery details when an order is placed, confirmed, packed, shipped, delivered or cancelled. Changing an order&apos;s
        status in Orders sends the matching email automatically (once per status).
      </p>
      {services.email.configured ? (
        <Ok>
          Sending from <b>{services.email.from}</b> via {services.email.host}.
        </Ok>
      ) : (
        <Warn>
          Email sending isn&apos;t set up yet. Until it is, emails are saved as files in <code>content/outbox</code> so you can open and check them.
        </Warn>
      )}

      <div className="mt-4 divide-y divide-aura-line rounded-lg border border-aura-line">
        {(
          [
            ["welcomeEmails", "Welcome email", "Sent once when someone creates an account (email, Google, Facebook, or when a mobile-number account adds its email)."],
            ["signInAlerts", "New sign-in alert", "Sent each time a customer signs in, with the time, sign-in method and device, so they notice if it wasn't them."],
          ] as const
        ).map(([key, label, hint]) => (
          <div key={key} className="flex items-center justify-between gap-4 px-4 py-3">
            <span>
              <b className="text-sm text-aura-ink">{label}</b>
              <span className="block text-xs text-aura-muted">{hint}</span>
            </span>
            <Toggle label={label} checked={content.settings[key]} onChange={(v) => update((d) => void (d.settings[key] = v))} onLabel="On" offLabel="Off" />
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-aura-line p-4">
          <p className="mb-2 text-sm font-semibold text-aura-ink">Preview each email</p>
          <div className="flex flex-wrap gap-2">
            {STATUSES.map(([id, label]) => (
              <a
                key={id}
                href={`/api/admin/email-preview?status=${id}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-aura-line px-2.5 py-1.5 text-xs font-semibold text-aura-ink hover:border-aura-emerald hover:text-aura-emerald"
              >
                {label} <ExternalLink className="h-3 w-3" />
              </a>
            ))}
          </div>
          <p className="mt-2 text-xs text-aura-muted">Uses your latest order (or sample products if there are none yet) and your theme colours and logo.</p>
        </div>
        <div className="rounded-lg border border-aura-line p-4">
          <p className="mb-2 text-sm font-semibold text-aura-ink">Send a test email</p>
          <div className="flex flex-wrap gap-2">
            <input className={`${inputCls} min-w-0 flex-1`} type="email" placeholder="you@example.com" value={to} onChange={(e) => setTo(e.target.value.trim())} />
            <select className={`${inputCls} w-auto`} value={status} onChange={(e) => setStatus(e.target.value)}>
              {STATUSES.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
            <button
              onClick={sendTest}
              disabled={busy || !to}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-aura-emerald px-4 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send
            </button>
          </div>
        </div>
      </div>

      <details className="mt-4 text-sm text-aura-ink/85">
        <summary className="cursor-pointer font-semibold text-aura-emerald">How to set up sending (Gmail or Google Workspace)</summary>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5 leading-6">
          <li>
            Turn on 2-Step Verification for the Google account, then open <b>myaccount.google.com/apppasswords</b> and create an app password named &quot;AURA store&quot;.
          </li>
          <li>
            Add these lines to <code>.env.local</code> and restart the site:
            <Env>{`SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=orders@yourdomain.com
SMTP_PASS=abcd efgh ijkl mnop
MAIL_FROM=AURA <orders@yourdomain.com>
SITE_URL=https://your-domain.com`}</Env>
          </li>
          <li>
            Any other email service works the same way (Zoho, Hostinger, Brevo, Amazon SES): use the SMTP host, port, username and password it gives you. <code>SITE_URL</code> makes
            the product photos and buttons in the email link to your live site.
          </li>
        </ol>
      </details>
    </section>
  );
}

export function SignInSettings() {
  const { services } = useAdmin();
  const rows = [
    { name: "Google", on: services.google, note: "Continue with Google" },
    { name: "Facebook", on: services.facebook, note: "Continue with Facebook" },
    {
      name: "Mobile number (SMS code)",
      on: !!services.sms && services.sms !== "test",
      note: services.sms === "test" ? "Test mode: the code is shown on screen. Add an SMS service before going live." : services.sms ? `Sending with ${services.sms.toUpperCase()}` : "",
    },
  ];
  return (
    <section className="rounded-lg border border-black/5 bg-white p-5">
      <h2 className="mb-1 font-bold text-aura-ink">Customer sign-in options</h2>
      <p className="mb-3 text-sm text-aura-muted">Email and password always works. Each option below shows on the sign-in page once its keys are in .env.local.</p>
      <ul className="mb-4 divide-y divide-aura-line rounded-lg border border-aura-line">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
            <span>
              <b className="text-aura-ink">{r.name}</b>
              {r.note && <span className="block text-xs text-aura-muted">{r.note}</span>}
            </span>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${r.on ? "bg-aura-sage text-aura-emerald" : "bg-aura-canvas text-aura-muted"}`}>{r.on ? "On" : "Not set up"}</span>
          </li>
        ))}
      </ul>
      <details className="text-sm text-aura-ink/85">
        <summary className="cursor-pointer font-semibold text-aura-emerald">How to set them up</summary>
        <div className="mt-2 space-y-4 leading-6">
          <div>
            <p className="font-semibold">Google</p>
            <p>
              In <b>console.cloud.google.com</b> → APIs &amp; Services → Credentials, create an <b>OAuth client ID</b> (Web application). Add this as an authorised redirect URI:
            </p>
            <Env>{`${services.siteUrl}/api/auth/google/callback`}</Env>
            <Env>{`GOOGLE_CLIENT_ID=xxxxxxxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxxxxxxx`}</Env>
          </div>
          <div>
            <p className="font-semibold">Facebook</p>
            <p>
              In <b>developers.facebook.com</b> create an app with <b>Facebook Login</b>, and add this as a valid OAuth redirect URI:
            </p>
            <Env>{`${services.siteUrl}/api/auth/facebook/callback`}</Env>
            <Env>{`FACEBOOK_APP_ID=1234567890
FACEBOOK_APP_SECRET=xxxxxxxx`}</Env>
          </div>
          <div>
            <p className="font-semibold">Mobile number (pick one SMS service)</p>
            <Env>{`# MSG91 (India, DLT-approved OTP template)
MSG91_AUTH_KEY=xxxxxxxx
MSG91_TEMPLATE_ID=xxxxxxxx

# or Fast2SMS
FAST2SMS_API_KEY=xxxxxxxx

# or Twilio
TWILIO_ACCOUNT_SID=ACxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxx
TWILIO_FROM=+1xxxxxxxxxx`}</Env>
          </div>
          <p className="text-xs text-aura-muted">Restart the site after changing .env.local. For the live site, set SITE_URL to your domain so the redirect addresses match.</p>
        </div>
      </details>
    </section>
  );
}
