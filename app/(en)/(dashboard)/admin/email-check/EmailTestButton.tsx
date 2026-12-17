"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Mail, XCircle } from "lucide-react";

type Result = { ok: boolean; to: string; mode: string; from: string; ms: number; error: string | null };

/** Plain-language hints for the mail errors we have actually seen. The raw error is always shown too. */
function hint(err: string): string | null {
  const e = err.toLowerCase();
  if (e.includes("not configured")) return "The server has no email settings. In Hostinger, add SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASS (or GMAIL_USER and GMAIL_APP_PASSWORD) to the website's environment variables, then redeploy.";
  if (e.includes("invalid login") || e.includes("535") || e.includes("auth")) return "The mail password is wrong or has expired. Make a new app password for the mailbox and update it in Hostinger's environment variables.";
  if (e.includes("dkim") || e.includes("5.7.9")) return "The receiving server wants a signed (DKIM) email. Use the Hostinger mail server (SMTP_*) for info@taxisaudiarabia.com instead of Gmail.";
  if (e.includes("timeout") || e.includes("econnrefused") || e.includes("etimedout")) return "The mail server did not answer. Check SMTP_HOST and SMTP_PORT (465 for SSL, 587 for STARTTLS).";
  if (e.includes("sender") || e.includes("from")) return "The mail server does not allow sending as this From address. EMAIL_FROM must be the same mailbox as SMTP_USER.";
  return null;
}

export function EmailTestButton() {
  const [busy, setBusy] = useState(false);
  const [r, setR] = useState<Result | null>(null);
  const [net, setNet] = useState("");
  async function run() {
    setBusy(true); setR(null); setNet("");
    try {
      const res = await fetch("/api/admin/email-check", { method: "POST" });
      const j = await res.json().catch(() => ({}));
      if (!res.ok && !("ok" in j)) setNet(j.error || `Request failed (${res.status})`);
      else setR(j as Result);
    } catch { setNet("Network error"); } finally { setBusy(false); }
  }
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <button onClick={run} disabled={busy} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />} Send a test email to me
      </button>
      {net && <p className="mt-3 text-sm text-rose-600">{net}</p>}
      {r && (r.ok ? (
        <p className="mt-3 flex items-start gap-2 text-sm text-emerald-700"><CheckCircle2 className="mt-0.5 h-4 w-4" /> Sent to {r.to} in {(r.ms / 1000).toFixed(1)} s. Check that inbox (and spam). If it arrived, customer emails work too.</p>
      ) : (
        <div className="mt-3 space-y-1 text-sm text-rose-700">
          <p className="flex items-start gap-2"><XCircle className="mt-0.5 h-4 w-4" /> Not sent. The mail server said: <b>{r.error}</b></p>
          {r.error && hint(r.error) && <p className="pl-6 text-slate-700">{hint(r.error)}</p>}
        </div>
      ))}
    </section>
  );
}
