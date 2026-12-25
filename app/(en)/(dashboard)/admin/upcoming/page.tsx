import { Metadata } from "next";
import { getMissed, getPastPriced, getUpcoming } from "@/lib/ops/upcoming";
import UpcomingClient from "./UpcomingClient";

export const metadata: Metadata = { title: "Leads | Admin Dashboard" };
export const dynamic = "force-dynamic";

export default async function UpcomingPage({ searchParams }: { searchParams: Promise<{ tab?: string; lead?: string }> }) {
  const sp = await searchParams;
  const { rows, today, syncError } = await getUpcoming();
  const missed = await getMissed();
  const pastPriced = await getPastPriced();
  return <UpcomingClient key={`${sp.tab ?? ""}|${sp.lead ?? ""}`} rows={rows} missed={missed} pastPriced={pastPriced} today={today} syncError={syncError ?? null} startTab={sp.tab} startLead={sp.lead} />;
}
