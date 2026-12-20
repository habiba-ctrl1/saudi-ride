-- 0038: Bookings page upgrade. ADDITIVE ONLY.
--  1) NO_SHOW value on the Prisma "BookingStatus" enum (customer did not turn up).
--  2) "BookingStatusHistory": one row per status change, with who/when/note, so the
--     booking drawer can show a timeline. No existing table or column is touched.
ALTER TYPE "BookingStatus" ADD VALUE IF NOT EXISTS 'NO_SHOW';

CREATE TABLE IF NOT EXISTS "BookingStatusHistory" (
  "id"         TEXT PRIMARY KEY,
  "bookingId"  TEXT NOT NULL REFERENCES "Booking"("id") ON DELETE CASCADE,
  "fromStatus" TEXT,
  "toStatus"   TEXT NOT NULL,
  "note"       TEXT,
  "changedBy"  TEXT,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "BookingStatusHistory_bookingId_createdAt_idx"
  ON "BookingStatusHistory" ("bookingId", "createdAt");
