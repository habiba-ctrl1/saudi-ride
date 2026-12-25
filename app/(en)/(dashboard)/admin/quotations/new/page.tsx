import { Metadata } from "next";
import { getQuotationWithDriver } from "@/lib/supabase/quotations";
import { getLastTemplate } from "@/lib/ops/desk";
import { splitNotes } from "@/lib/ops/quote-template";
import { NewQuotationClient, type CopyFrom } from "./NewQuotationClient";

export const metadata: Metadata = { title: "New Quotation | Admin Dashboard" };
export const dynamic = "force-dynamic";

// ?from=<quotation id> starts a new quotation for the same client with the same template (date and price left empty).
export default async function NewQuotationPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  let copyFrom: CopyFrom | null = null;
  if (from && /^[0-9a-f-]{36}$/i.test(from)) {
    const { row } = await getQuotationWithDriver(from);
    if (row) {
      const n = splitNotes(row.luggage_notes);
      copyFrom = {
        ref: row.quote_reference, client_id: row.client_id ?? null, name: row.customer_name, phone: row.customer_phone, email: row.customer_email ?? "",
        pickup: row.pickup_location, drop: row.drop_location, tripType: row.trip_type, vehicle: row.vehicle_type_requested ?? "sedan",
        pax: row.passengers_count != null ? String(row.passengers_count) : "", luggage: n.luggage, template: n.template,
      };
    }
  }
  const lastTemplate = copyFrom ? null : await getLastTemplate();
  return <NewQuotationClient copyFrom={copyFrom} lastTemplate={lastTemplate} />;
}
