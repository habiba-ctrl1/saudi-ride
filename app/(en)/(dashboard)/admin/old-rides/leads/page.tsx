import { Metadata } from "next";
import { getMissed, getPastPriced } from "@/lib/ops/upcoming";
import OldLeadsClient from "./OldLeadsClient";

export const metadata: Metadata = { title: "Old leads | Admin Dashboard" };
export const dynamic = "force-dynamic";

export default async function OldLeadsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const missed = await getMissed();
  const pastPriced = (await getPastPriced()).filter((r) => r.kind === "lead"); // quotations are on the Rides tab
  return <OldLeadsClient missed={missed} pastPriced={pastPriced} startTab={tab} />;
}
