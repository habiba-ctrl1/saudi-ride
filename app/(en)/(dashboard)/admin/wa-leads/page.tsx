import { Metadata } from "next";
import { listWaClicks, waReportByLanding } from "@/lib/ops/wa-attribution";
import WaLeadsClient from "./WaLeadsClient";

export const metadata: Metadata = { title: "WhatsApp Leads | Admin Dashboard" };
export const dynamic = "force-dynamic";

export default async function WaLeadsPage({ searchParams }: { searchParams: Promise<{ q?: string; days?: string }> }) {
  const sp = await searchParams;
  const days = [7, 30, 90, 365].includes(Number(sp.days)) ? Number(sp.days) : 30;
  const q = (sp.q ?? "").slice(0, 40);
  const [clicks, report] = await Promise.all([listWaClicks(days, q), waReportByLanding(days)]);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-[#F5F0E8]">WhatsApp Leads</h1>
        <p className="text-xs text-[#7C8088]">
          Every WhatsApp button on the website adds a code like <b>Ref: W-7K3QX</b> to the customer&apos;s message. Search that code here to see
          which page the customer came from, then mark what happened. The table below shows which landing pages bring chats and bookings.
        </p>
      </div>
      <WaLeadsClient clicks={clicks} report={report} days={days} q={q} />
    </div>
  );
}
