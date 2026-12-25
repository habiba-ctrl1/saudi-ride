import { Metadata } from "next";
import { getBoard, getLastTemplate, getLeadDraft } from "@/lib/ops/desk";
import DeskClient from "./DeskClient";

export const metadata: Metadata = { title: "Ride Desk | Admin Dashboard" };
export const dynamic = "force-dynamic";

export default async function DeskPage({ searchParams }: { searchParams: Promise<{ lead?: string }> }) {
  const { lead: leadId } = await searchParams;
  // Sequential on purpose: the DB pool is small.
  const board = await getBoard();
  const lastTemplate = await getLastTemplate();
  const lead = leadId ? await getLeadDraft(leadId) : null;
  return <DeskClient key={lead?.id ?? "new"} board={board} lastTemplate={lastTemplate} lead={lead} />;
}
