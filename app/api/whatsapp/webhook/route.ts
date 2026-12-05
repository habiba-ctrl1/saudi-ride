import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { ingestWebhook } from "@/lib/ops/wa-inbox";

// WhatsApp Cloud API / BSP webhook. Receives messages only — never sends anything.
// Auth: the URL registered with the provider carries ?key=<WA_WEBHOOK_SECRET>. Without the env
// var set, every request is refused, so nothing is stored until the owner configures it.
// GET supports Meta's verification handshake (hub.verify_token must equal the same secret).
export const dynamic = "force-dynamic";

function keyOk(given: string | null): boolean {
  const secret = process.env.WA_WEBHOOK_SECRET;
  if (!secret || secret.length < 16 || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(request: Request) {
  const u = new URL(request.url);
  if (u.searchParams.get("hub.mode") === "subscribe" && keyOk(u.searchParams.get("hub.verify_token"))) {
    return new NextResponse(u.searchParams.get("hub.challenge") ?? "", { status: 200 });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

export async function POST(request: Request) {
  if (!keyOk(new URL(request.url).searchParams.get("key"))) {
    return new NextResponse("Forbidden", { status: 403 });
  }
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  try {
    const stored = await ingestWebhook(body);
    return NextResponse.json({ ok: true, stored });
  } catch (e) {
    console.error("wa webhook ingest failed", e);
    // 500 so the provider retries; the raw body is already saved in wa_webhook_events when possible.
    return NextResponse.json({ error: "ingest failed" }, { status: 500 });
  }
}
