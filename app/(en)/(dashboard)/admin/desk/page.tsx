import { Metadata } from "next";
import { getBoard, getLastTemplate, getLeadDraft } from "@/lib/ops/desk";
import { listAssignable } from "@/lib/ops/drivers";
import DeskClient from "./DeskClient";

export const metadata: Metadata = { title: "Ride Desk | Admin Dashboard" };
export const dynamic = "force-dynamic";

export default async function DeskPage({ searchParams }: { searchParams: Promise<{ lead?: string }> }) {
  const { lead: leadId } = await searchParams;
  // Sequential on purpose: the DB pool is small.
  const board = await getBoard();
  const [drivers, lastTemplate] = await Promise.all([listAssignable(), getLastTemplate()]);
  const lead = leadId ? await getLeadDraft(leadId) : null;
  return <DeskClient key={lead?.id ?? "new"} board={board} drivers={drivers} lastTemplate={lastTemplate} lead={lead} />;
}
