import { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { PricingBookClient } from "../PricingBookClient";

export const metadata: Metadata = { title: "Quote Evidence Log | Admin Dashboard" };
export const dynamic = "force-dynamic";

export default async function AdminPricingEvidencePage() {
  const entries = await prisma.priceBookEntry.findMany({ orderBy: { createdAt: "desc" } });

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold text-slate-900">Quote Evidence Log</h1>
          <p className="text-slate-600 mt-1 text-sm">
            {entries.length} quoted prices saved. Every route + vehicle price you&apos;ve given a
            client, in one lookup table — so the next quote for the same route is consistent.
          </p>
        </div>
        <Link
          href="/admin/pricing-book"
          className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700 hover:underline w-fit"
        >
          Pricing Rules <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      <PricingBookClient
        entries={entries.map((e) => ({
          id: e.id,
          fromCity: e.fromCity,
          toCity: e.toCity,
          vehicleType: e.vehicleType,
          price: e.price,
          currency: e.currency,
          tripType: e.tripType,
          notes: e.notes,
          source: e.source,
          isActive: e.isActive,
          routeFamily: e.routeFamily,
          crossBorder: e.crossBorder,
          priceKind: e.priceKind,
          createdAt: e.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
