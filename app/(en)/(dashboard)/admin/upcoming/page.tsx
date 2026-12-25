import { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMissed, getPastPriced, getUpcoming } from "@/lib/ops/upcoming";
import UpcomingClient from "./UpcomingClient";

export const metadata: Metadata = { title: "Leads | Admin Dashboard" };
export const dynamic = "force-dynamic";

export default async function UpcomingPage({ searchParams }: { searchParams: Promise<{ tab?: string; lead?: string }> }) {
  const sp = await searchParams;
  if (sp.tab === "missed") redirect("/admin/old-rides/leads"); // old bookmarks
  if (sp.lead && /^[0-9a-f-]{36}$/i.test(sp.lead)) redirect(`/admin/send/${sp.lead}`);
  const { rows, today, syncError } = await getUpcoming();
  const missed = await getMissed();
  const pastPriced = (await getPastPriced()).filter((r) => r.kind === "lead");
  return <UpcomingClient key={sp.tab ?? ""} rows={rows} oldCount={missed.length + pastPriced.length} today={today} syncError={syncError ?? null} startTab={sp.tab} />;
}
