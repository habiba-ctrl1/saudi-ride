import { Metadata } from "next";
import { getUpcoming } from "@/lib/ops/upcoming";
import UpcomingClient from "./UpcomingClient";

export const metadata: Metadata = { title: "Upcoming Leads | Admin Dashboard" };
export const dynamic = "force-dynamic";

export default async function UpcomingPage() {
  const { rows, today, syncError } = await getUpcoming();
  return <UpcomingClient rows={rows} today={today} syncError={syncError ?? null} />;
}
