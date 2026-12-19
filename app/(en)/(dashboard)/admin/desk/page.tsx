import { Metadata } from "next";
import { getBoard, getLastTemplate } from "@/lib/ops/desk";
import { listAssignable } from "@/lib/ops/drivers";
import DeskClient from "./DeskClient";

export const metadata: Metadata = { title: "Ride Desk | Admin Dashboard" };
export const dynamic = "force-dynamic";

export default async function DeskPage() {
  // Sequential on purpose: the DB pool is small.
  const board = await getBoard();
  const [drivers, lastTemplate] = await Promise.all([listAssignable(), getLastTemplate()]);
  return <DeskClient board={board} drivers={drivers} lastTemplate={lastTemplate} />;
}
