import { keyValue } from "@/lib/keys";
import net from "net";
import tls from "tls";
import { randomBytes } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";

/**
 * Sends email over SMTP (Gmail, Zoho, Hostinger, Outlook, Amazon SES …) with
 * no extra packages. Settings come from .env.local:
 *
 *   SMTP_HOST=smtp.gmail.com
 *   SMTP_PORT=465            (465 = SSL, 587 = STARTTLS)
 *   SMTP_USER=you@gmail.com
 *   SMTP_PASS=your-app-password
 *   MAIL_FROM="AURA <you@gmail.com>"
 *
 * Without SMTP settings, emails are saved as .html files in content/outbox
 * so you can open and check them while building the shop.
 */

export interface MailConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
  secure: boolean;
}

export async function mailConfig(): Promise<MailConfig | null> {
  const host = (await keyValue("SMTP_HOST"))?.trim();
  const user = (await keyValue("SMTP_USER"))?.trim();
  const pass = (await keyValue("SMTP_PASS"))?.replace(/\s+/g, ""); // Gmail shows app passwords with spaces
  if (!host || !user || !pass) return null;
  const port = Number(await keyValue("SMTP_PORT")) || 465;
  return {
    host,
    port,
    user,
    pass,
    from: (await keyValue("MAIL_FROM"))?.trim() || user,
    secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "1" || process.env.SMTP_SECURE === "true" : port === 465,
  };
}

export interface Mail {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Used for the preview file name when SMTP isn't set up */
  tag?: string;
}

export interface SendResult {
  ok: boolean;
  /** "smtp" when sent, "outbox" when saved as a preview file */
  via: "smtp" | "outbox";
  file?: string;
  error?: string;
}

const encodeHeader = (s: string) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s).toString("base64")}?=`);
const addressOf = (s: string) => (/<([^>]+)>/.exec(s)?.[1] ?? s).trim();
const wrap76 = (b64: string) => b64.replace(/.{1,76}/g, "$&\r\n");

/** Formats "Name <a@b.c>" with an encoded name when needed */
function fromHeader(from: string) {
  const m = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/.exec(from);
  return m && m[1] ? `${encodeHeader(m[1])} <${m[2]}>` : from;
}

function buildMessage(cfg: MailConfig, mail: Mail) {
  const boundary = "aura-" + randomBytes(12).toString("hex");
  const domain = addressOf(cfg.from).split("@")[1] || "localhost";
  return [
    `From: ${fromHeader(cfg.from)}`,
    `To: ${mail.to}`,
    `Subject: ${encodeHeader(mail.subject)}`,
    `Date: ${new Date().toUTCString().replace("GMT", "+0000")}`,
    `Message-ID: <${Date.now()}.${randomBytes(6).toString("hex")}@${domain}>`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    wrap76(Buffer.from(mail.text).toString("base64")),
    `--${boundary}`,
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    wrap76(Buffer.from(mail.html).toString("base64")),
    `--${boundary}--`,
    "",
  ].join("\r\n");
}

/** A tiny SMTP conversation: one message, one recipient. */
function smtp(cfg: MailConfig, mail: Mail): Promise<void> {
  return new Promise((resolve, reject) => {
    let socket: net.Socket | tls.TLSSocket;
    let buffer = "";
    let waiter: ((code: number, text: string) => void) | null = null;
    let lines: string[] = [];
    const timer = setTimeout(() => fail(new Error("The mail server took too long to answer.")), 30_000);
    let done = false;
    const fail = (e: Error) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      socket?.destroy();
      reject(e);
    };

    const onData = (chunk: Buffer) => {
      buffer += chunk.toString("utf8");
      let i: number;
      while ((i = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, i).replace(/\r$/, "");
        buffer = buffer.slice(i + 1);
        lines.push(line);
        if (/^\d{3} /.test(line) || /^\d{3}$/.test(line)) {
          const code = Number(line.slice(0, 3));
          const text = lines.join("\n");
          lines = [];
          const w = waiter;
          waiter = null;
          w?.(code, text);
        }
      }
    };
    const read = () => new Promise<{ code: number; text: string }>((res) => (waiter = (code, text) => res({ code, text })));
    const send = async (cmd: string, expect: number[], hideInError = false) => {
      const reply = read();
      socket.write(cmd + "\r\n");
      const r = await reply;
      if (!expect.includes(r.code)) throw new Error(`Mail server refused ${hideInError ? "the sign-in" : cmd.split(" ")[0]}: ${r.text.slice(0, 200)}`);
      return r;
    };
    const attach = (s: net.Socket | tls.TLSSocket) => {
      socket = s;
      s.on("data", onData);
      s.on("error", (e) => fail(e));
    };

    const run = async () => {
      const greeting = await read();
      if (greeting.code !== 220) throw new Error(`Mail server said: ${greeting.text}`);
      const name = "aura-store";
      let ehlo = await send(`EHLO ${name}`, [250]);
      if (!cfg.secure) {
        if (!/STARTTLS/i.test(ehlo.text)) throw new Error("The mail server doesn't offer a secure connection (STARTTLS) on this port.");
        await send("STARTTLS", [220]);
        socket.removeAllListeners("data");
        await new Promise<void>((ok, bad) => {
          const up = tls.connect({ socket: socket as net.Socket, servername: cfg.host }, () => ok());
          up.once("error", bad);
          attach(up);
        });
        ehlo = await send(`EHLO ${name}`, [250]);
      }
      if (/AUTH[^\n]*PLAIN/i.test(ehlo.text)) {
        await send(`AUTH PLAIN ${Buffer.from(`\0${cfg.user}\0${cfg.pass}`).toString("base64")}`, [235], true);
      } else {
        await send("AUTH LOGIN", [334]);
        await send(Buffer.from(cfg.user).toString("base64"), [334], true);
        await send(Buffer.from(cfg.pass).toString("base64"), [235], true);
      }
      await send(`MAIL FROM:<${addressOf(cfg.from)}>`, [250]);
      await send(`RCPT TO:<${addressOf(mail.to)}>`, [250, 251]);
      await send("DATA", [354]);
      // lines starting with "." are doubled (none in base64, but headers could)
      const body = buildMessage(cfg, mail).replace(/\r\n\./g, "\r\n..");
      await send(body + "\r\n.", [250]);
      socket.write("QUIT\r\n");
      done = true;
      clearTimeout(timer);
      socket.end();
      resolve();
    };

    const onConnect = () => run().catch(fail);
    if (cfg.secure) attach(tls.connect({ host: cfg.host, port: cfg.port, servername: cfg.host }, onConnect));
    else attach(net.connect({ host: cfg.host, port: cfg.port }, onConnect));
  });
}

export async function sendMail(mail: Mail): Promise<SendResult> {
  const cfg = await mailConfig();
  if (!cfg) {
    // not set up: keep a copy to open in the browser
    try {
      const dir = path.join(process.cwd(), "content", "outbox");
      await mkdir(dir, { recursive: true });
      const file = path.join(dir, `${new Date().toISOString().replace(/[:.]/g, "-")}-${(mail.tag ?? "email").replace(/[^\w-]/g, "")}.html`);
      await writeFile(file, `<!-- To: ${mail.to} | Subject: ${mail.subject} -->\n${mail.html}`);
      console.info(`[email] SMTP isn't set up, so the "${mail.subject}" email to ${mail.to} was saved to ${file}`);
      return { ok: true, via: "outbox", file };
    } catch (e) {
      return { ok: false, via: "outbox", error: e instanceof Error ? e.message : String(e) };
    }
  }
  try {
    await smtp(cfg, mail);
    return { ok: true, via: "smtp" };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    console.error(`[email] couldn't send "${mail.subject}" to ${mail.to}: ${error}`);
    return { ok: false, via: "smtp", error };
  }
}
