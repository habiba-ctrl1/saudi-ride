import type { Metadata } from "next";
import { getOldRides } from "@/lib/ops/old-rides";
import { listAssignable } from "@/lib/ops/drivers";
import OldRidesClient from "./OldRidesClient";

export const metadata: Metadata = { title: "Old rides | Admin Dashboard" };
export const dynamic = "force-dynamic";

export default async function OldRidesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const { toCheck, done } = await getOldRides();
  const drivers = await listAssignable();
  return <OldRidesClient toCheck={toCheck} done={done} drivers={drivers} startTab={tab} />;
}
