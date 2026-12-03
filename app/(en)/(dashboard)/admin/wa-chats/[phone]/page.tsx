import { Metadata } from "next";
import Link from "next/link";
import { getThread } from "@/lib/ops/wa-inbox";

export const metadata: Metadata = { title: "WhatsApp Chat | Admin Dashboard" };
export const dynamic = "force-dynamic";

const ksa = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Riyadh", dateStyle: "medium", timeStyle: "short" });

export default async function WaChatPage({ params }: { params: Promise<{ phone: string }> }) {
  const phone = (await params).phone.replace(/\D/g, "");
  const { name, messages } = await getThread(phone);
  return (
    <div className="space-y-4">
      <div>
        <Link href="/admin/wa-chats" className="text-xs text-[#7C8088] hover:text-[#F5F0E8]">← All chats</Link>
        <h1 className="text-xl font-bold text-[#F5F0E8]">{name || `+${phone}`}</h1>
        <p className="text-xs text-[#7C8088]">
          +{phone} · {messages.length} messages ·{" "}
          <a href={`https://wa.me/${phone}`} target="_blank" rel="noopener noreferrer" className="text-[#C9A84C]">Open in WhatsApp</a>
        </p>
      </div>
      <div className="mx-auto max-w-2xl space-y-2">
        {messages.length === 0 && <p className="text-xs text-[#7C8088]">No messages stored for this number.</p>}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.direction === "out" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[80%] rounded-xl px-3 py-2 text-xs ${m.direction === "out" ? "bg-[#16A34A]/20 text-[#F5F0E8]" : "bg-white/5 text-[#F5F0E8]"}`}>
              <div className="whitespace-pre-wrap break-words">{m.body}</div>
              <div className="mt-1 text-[10px] text-[#7C8088]">
                {ksa(m.sent_at)}{m.source === "history" ? " · imported" : ""}{m.ref ? ` · ${m.ref}` : ""}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
