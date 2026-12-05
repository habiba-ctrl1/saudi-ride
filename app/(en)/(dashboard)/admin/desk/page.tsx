import { Metadata } from "next";
import { getBoard } from "@/lib/ops/desk";
import DeskClient from "./DeskClient";

export const metadata: Metadata = { title: "Ride Desk | Admin Dashboard" };
export const dynamic = "force-dynamic";

export default async function DeskPage() {
  const board = await getBoard();
  return <DeskClient board={board} />;
}
