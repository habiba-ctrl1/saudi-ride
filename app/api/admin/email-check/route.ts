import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { emailTransportInfo, sendEmailStrict } from "@/lib/notifications";
import { INTERNAL_BCC } from "@/lib/ops/comms";

export const runtime = "nodejs";

// POST /api/admin/email-check — sends ONE test email to the signed-in admin's own address (or the office inbox),
// never to a customer, and returns the mail server's exact answer so a failing setup can be fixed.
export async function POST() {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const to = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(auth.email) ? auth.email : INTERNAL_BCC;
  const info = emailTransportInfo();
  const when = new Date().toLocaleString("en-GB", { timeZone: "Asia/Riyadh" });
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#111">
    <p><b>Taxi Saudi Arabia — test email</b></p>
    <p>If you can read this, the CRM can send email. Sent ${when} (KSA) from ${info.from} via ${info.mode === "smtp" ? info.host : info.mode}.</p></div>`;
  const started = Date.now();
  const r = await sendEmailStrict(to, "[TSA] Email check · test message", html);
  return NextResponse.json({ ok: r.ok, to, mode: info.mode, from: info.from, ms: Date.now() - started, error: r.ok ? null : r.error });
}
