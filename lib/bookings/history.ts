import { prisma } from "@/lib/prisma";

/** Append one row to the booking's status timeline. Never throws: history must not block a status change. */
export async function recordStatusChange(args: {
  bookingId: string;
  from: string | null;
  to: string;
  note?: string | null;
  changedBy?: string | null;
}) {
  try {
    await prisma.bookingStatusHistory.create({
      data: {
        bookingId: args.bookingId,
        fromStatus: args.from,
        toStatus: args.to,
        note: args.note?.trim() || null,
        changedBy: args.changedBy ?? null,
      },
    });
  } catch (err) {
    console.error("recordStatusChange failed:", err);
  }
}
