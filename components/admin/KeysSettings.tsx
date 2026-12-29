"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, KeyRound, LoaderCircle, RotateCcw } from "lucide-react";
import { useAdmin } from "@/components/admin/AdminContext";
import { Button, inputCls } from "@/components/admin/ui";

interface KeyStatus {
  name: string;
  source: "admin" | "hosting" | "none";
  preview: string;
}

// keep in step with lib/keys.ts (that file is server-only)
const FIELDS = [
  { name: "RAZORPAY_KEY_ID", group: "Razorpay", label: "Key ID", secret: false, hint: "Starts with rzp_live_ (or rzp_test_ for testing)" },
  { name: "RAZORPAY_KEY_SECRET", group: "Razorpay", label: "Key Secret", secret: true, hint: "Shown once in Razorpay when you generate the key" },
  { name: "RAZORPAY_WEBHOOK_SECRET", group: "Razorpay", label: "Webhook Secret", secret: true, hint: "The secret you typed when creating the webhook, not the web address" },
  { name: "SMTP_HOST", group: "Email (SMTP)", label: "SMTP host", secret: false, hint: "e.g. smtp.hostinger.com" },
  { name: "SMTP_PORT", group: "Email (SMTP)", label: "SMTP port", secret: false, hint: "465 (SSL) or 587" },
  { name: "SMTP_USER", group: "Email (SMTP)", label: "User name", secret: false, hint: "Usually the full email address" },
  { name: "SMTP_PASS", group: "Email (SMTP)", label: "Password", secret: true, hint: "The mailbox password" },
  { name: "MAIL_FROM", group: "Email (SMTP)", label: "Send emails from", secret: false, hint: "e.g. EVERSELL <eversell@greensparrows.com>" },
] as const;

const SOURCE = {
  admin: { text: "Saved here", cls: "bg-aura-sage text-aura-emerald" },
  hosting: { text: "From Hostinger", cls: "bg-sky-50 text-sky-800" },
  none: { text: "Not set", cls: "bg-amber-50 text-amber-900" },
} as const;

/** Admin → Settings → Payment & email keys */
export default function KeysSettings() {
  const { notify, defaultPassword } = useAdmin();
  const [status, setStatus] = useState<KeyStatus[] | null>(null);
  const [error, setError] = useState("");
  // typed new values; null = "remove the saved one"
  const [edits, setEdits] = useState<Record<string, string | null>>({});
  const [show, setShow] = useState<Record<string, boolean>>({});
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/admin/keys", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => (d.keys ? setStatus(d.keys) : setError(d.error || "Couldn’t load the keys.")))
      .catch(() => setError("Couldn’t load the keys."));
  }, []);

  const changes = Object.entries(edits).filter(([, v]) => v === null || v.trim() !== "");
  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const r = await fetch("/api/admin/keys", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password, values: Object.fromEntries(changes) }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Couldn’t save.");
      setStatus(d.keys);
      setEdits({});
      setShow({});
      setPassword("");
      notify("Keys saved. The store uses them within a few seconds, no restart needed.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t save.");
    } finally {
      setSaving(false);
    }
  };

  const groups = [...new Set(FIELDS.map((f) => f.group))];

  return (
    <section className="rounded-lg border border-black/5 bg-white p-5">
      <h2 className="flex items-center gap-2 font-bold text-aura-ink">
        <KeyRound className="h-4 w-4 text-aura-emerald" /> Payment &amp; email keys
      </h2>
      <p className="mt-1 max-w-3xl text-sm text-aura-muted">
        A key saved here is used instead of the one in Hostinger. Remove it to go back to Hostinger&rsquo;s. Secret keys are never shown again after saving, only their last 4 characters.
      </p>

      {defaultPassword && (
        <p className="mt-3 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          To save keys here, first set your own <b>ADMIN_PASSWORD</b> in Hostinger&rsquo;s environment variables.
        </p>
      )}

      {!status && !error && (
        <p className="mt-4 flex items-center gap-2 text-sm text-aura-muted">
          <LoaderCircle className="h-4 w-4 animate-spin" /> Loading…
        </p>
      )}

      {status &&
        groups.map((g) => (
          <div key={g} className="mt-5">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-aura-muted">{g}</h3>
            <div className="divide-y divide-aura-line rounded-lg border border-aura-line">
              {FIELDS.filter((f) => f.group === g).map((f) => {
                const st = status.find((s) => s.name === f.name) ?? { name: f.name, source: "none" as const, preview: "" };
                const edit = edits[f.name];
                const removing = edit === null;
                return (
                  <div key={f.name} className="grid gap-2 p-3 md:grid-cols-[13rem_1fr] md:items-center">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-aura-ink">{f.label}</p>
                      <p className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className={`rounded-full px-2 py-0.5 font-semibold ${SOURCE[st.source].cls}`}>{SOURCE[st.source].text}</span>
                        {st.preview && <span className="truncate font-mono text-aura-muted">{st.preview}</span>}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {removing ? (
                        <p className="flex-1 rounded-lg bg-aura-canvas px-3 py-2 text-sm text-aura-muted">
                          Will use Hostinger&rsquo;s value after saving.
                        </p>
                      ) : (
                        <div className="relative flex-1">
                          <input
                            className={`${inputCls} ${f.secret ? "pr-10" : ""} font-mono text-sm`}
                            type={f.secret && !show[f.name] ? "password" : "text"}
                            value={edit ?? ""}
                            onChange={(e) => setEdits((x) => ({ ...x, [f.name]: e.target.value }))}
                            placeholder={st.source === "none" ? f.hint : `New ${f.label.toLowerCase()} (leave empty to keep)`}
                            autoComplete="off"
                            spellCheck={false}
                            maxLength={250}
                          />
                          {f.secret && (
                            <button
                              type="button"
                              onClick={() => setShow((x) => ({ ...x, [f.name]: !x[f.name] }))}
                              aria-label={show[f.name] ? `Hide ${f.label}` : `Show ${f.label}`}
                              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-aura-muted hover:text-aura-ink"
                            >
                              {show[f.name] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          )}
                        </div>
                      )}
                      {(st.source === "admin" || removing) && (
                        <button
                          type="button"
                          onClick={() => setEdits((x) => ({ ...x, [f.name]: removing ? "" : null }))}
                          className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-2 text-xs font-semibold text-aura-muted ring-1 ring-aura-line hover:text-aura-ink"
                          title={removing ? "Keep the saved value" : "Remove the saved value and use Hostinger’s"}
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> {removing ? "Undo" : "Use Hostinger’s"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}

      {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}

      {status && (
        <div className="mt-5 flex flex-wrap items-end gap-3 rounded-lg bg-aura-canvas p-4">
          <label className="min-w-[14rem] flex-1">
            <span className="mb-1.5 block text-sm font-semibold text-aura-ink">Your admin password</span>
            <input
              className={inputCls}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="Needed to change keys"
            />
          </label>
          <Button variant="accent" onClick={save} disabled={!changes.length || !password || saving || defaultPassword}>
            {saving && <LoaderCircle className="h-4 w-4 animate-spin" />} Save {changes.length ? `${changes.length} change${changes.length > 1 ? "s" : ""}` : "keys"}
          </Button>
        </div>
      )}
    </section>
  );
}
