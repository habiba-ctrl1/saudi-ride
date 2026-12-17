import { DEFAULT_OG_IMAGES } from "@/lib/og";
import { Metadata } from "next";
import { MapPin, ArrowRight, Car, Building2, CheckCircle2, PlaneLanding, HelpCircle, ExternalLink, MessageCircle, Briefcase } from "lucide-react";
import Link from "next/link";
import { contactConfig } from "@/lib/config/contact";
import Image from "next/image";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { faqSchema, airportTaxiServiceSchema } from "@/lib/schema";
import { TLDRSummary } from "@/components/seo/TLDRSummary";
import WhatsAppQuoteForm from "@/components/booking/WhatsAppQuoteForm";
import { ProcessTimeline } from "@/components/visual/ProcessTimeline";
import { AIRPORT_DETAILS } from "@/lib/data/airports";
import { ROUTES_DATA } from "@/lib/data/routes";
import RedSeaHub from "@/components/location/cluster/RedSeaHub";
import { RSI_HUB } from "@/lib/data/red-sea-cluster";
import { MedAirportExtras } from "@/components/location/cluster/MedAirportExtras";

export const revalidate = 86400;

export function generateStaticParams() {
  return Object.keys(AIRPORT_DETAILS).map((slug) => ({ slug }));
}

interface PageProps {
  params: Promise<{
    slug: string;
  }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const airportData = AIRPORT_DETAILS[slug.toLowerCase()];

  if (!airportData) return { title: "Airport Not Found" };

  // RSI hub (2026-10-08, owner-approved title). Own metadata from red-sea-cluster.ts.
  if (slug === "red-sea") {
    const url = "https://taxisaudiarabia.com/airports/red-sea";
    return {
      title: RSI_HUB.title,
      description: RSI_HUB.description,
      alternates: { canonical: url },
      openGraph: {
        title: RSI_HUB.ogTitle,
        description: RSI_HUB.ogDescription,
        type: "website",
        url,
        images: [{ url: "/red-sea/rsi-og.png", width: 1200, height: 630, alt: "Illustration of a private SUV transfer from Red Sea International Airport to the Red Sea coast" }],
      },
      twitter: { card: "summary_large_image", title: RSI_HUB.title, description: RSI_HUB.description, images: ["/red-sea/rsi-og.png"] },
    };
  }

  // Evidenced CTR fix (GSC 7-day, 2026-08-28): MED had 121 impressions / 0
  // clicks at pos ~26; RUH's premium terminal queries ("ruh terminal 4 car
  // service", "med airport car service") had 0 clicks at pos 31-45. Searchers
  // use "car service" + terminal, which the old taxi-only titles omitted —
  // "car service" is also the premium-intent term we want to rank for.
  const TITLE_OVERRIDES: Record<string, string> = {
    "prince-mohammad-madinah": "Madinah Airport Taxi & Private Car Service (MED) | Meet & Greet",
    // Lead with the city travellers actually search + add "car service" for the
    // premium intent GSC shows ("ruh terminal X car service").
    "king-abdulaziz-jeddah": "Jeddah Airport Taxi (JED) | King Abdulaziz International Airport",
    // 2026-11-28 owner-approved title (seo/CTR-BATCH-2026-11-28.md) T1. Was "Riyadh Airport Taxi & Car Service (RUH) | All Terminals".
    "king-khalid-riyadh": "Riyadh Airport Taxi (RUH) — Pre-Booked Car, Flight Tracked, 24/7",
    "king-fahd-dammam": "Dammam Airport Taxi (DMM) | King Fahd International Airport",
    // 2026-11-13: GSC 3mo = 50 impr, 0 clicks, pos 35 (not a protected ranking). Adds "private transfer" intent.
    "alula": "AlUla Airport (ULH) Private Transfer | Meet & Greet",
  };
  const DESCRIPTION_OVERRIDES: Record<string, string> = {
    "prince-mohammad-madinah": "Madinah Airport (MED) taxi & private car service — a pre-booked private transfer to your Madinah (Medina) hotel near Masjid an-Nabawi (~25 min). Meet & greet, chauffeur, family vans; get the current fare on WhatsApp, 24/7.",
    "king-abdulaziz-jeddah": "Jeddah Airport (JED) taxi — King Abdulaziz International Airport to Makkah, Madinah or your Jeddah hotel. Meet & greet, flight tracking, fare confirmed on WhatsApp, 24/7.",
    // 2026-11-28 CTR pass (seo/CTR-BATCH-2026-11-28.md): description only; title/H1 unchanged.
    // 2026-12-14: GSC 90d = 1,404 impr / 7 clicks; the page sits at pos 5-10 for
    // "ruh terminal 1-5 taxi / car service / pickup" with ~0 clicks. Name the
    // terminals and "car service" so the snippet matches those searches.
    // Owner-approved title left as it is.
    "king-khalid-riyadh": "Riyadh airport (RUH) taxi & car service from Terminals 1–5: pre-booked, flight tracked, driver meets you at arrivals. Fixed fare to Olaya or KAFD, 24/7.",
    "king-fahd-dammam": "Dammam Airport (DMM) taxi — King Fahd International Airport to Dammam, Khobar, Dhahran or Jubail. Meet & greet, fare confirmed on WhatsApp, 24/7.",
    "alula": "Pre-book a private transfer from AlUla International Airport (ULH) to your resort, hotel or Hegra — on-demand taxis at ULH are very limited. Meet & greet, flight tracking, fare agreed before you travel.",
  };

  const title = TITLE_OVERRIDES[slug] ?? `Taxi from ${airportData.name} (${airportData.code}) | Taxi Saudi Arabia`;
  const description = DESCRIPTION_OVERRIDES[slug] ?? `Book your airport transfer from ${airportData.name}. Reliable private transfer service, quoted on WhatsApp, with meet & greet included at ${airportData.code} airport.`;

  return {
    title,
    description,
    alternates: {
      canonical: `https://taxisaudiarabia.com/airports/${slug}`,
    },
    openGraph: {
      title: `Taxi Service at ${airportData.code} Airport | Taxi Saudi Arabia`,
      description: airportData.description,
      type: "website",
      url: `https://taxisaudiarabia.com/airports/${slug}`,
      images: DEFAULT_OG_IMAGES,
    },
    // G1 template fix — twitter.title otherwise falls back to the site-wide
    // default instead of this page's own title.
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

const STATIC_AIRPORT_ROUTES: Record<string, string[]> = {
  "king-abdulaziz-jeddah": [
    "jeddah-airport-to-makkah",
    "jeddah-airport-to-madinah",
    "jeddah-airport-to-makkah-clock-tower",
    "jeddah-airport-to-jeddah-city",
    "jeddah-airport-to-taif",
  ],
  "prince-mohammad-madinah": [
    "madinah-airport-to-city",
    "madinah-airport-to-madinah-markaziyah",
    "madinah-airport-to-makkah",
  ],
};

export default async function AirportLandingPage({ params }: PageProps) {
  const { slug } = await params;
  const airportKey = slug.toLowerCase();
  const airportData = AIRPORT_DETAILS[airportKey];

  if (!airportData) {
    notFound();
  }

  // RSI hub renders its own bespoke layout (lib/data/red-sea-cluster.ts).
  if (airportKey === "red-sea") return <RedSeaHub />;

  // Fetch routes connected to this airport (best-effort — a DB hiccup during
  // build must not fail the static export for every page in the site).
  let airportRoutes: Awaited<ReturnType<typeof db.route.findMany>> = [];
  try {
    airportRoutes = await db.route.findMany({
      where: {
        OR: [
          { fromCity: { contains: airportData.code, mode: 'insensitive' } },
          { toCity: { contains: airportData.code, mode: 'insensitive' } },
          { slug: { in: airportData.priorityRoutes } }
        ]
      },
      take: 6
    });
  } catch (error) {
    console.error(`❌ Airport routes fetch failed for ${airportKey}. Rendering without related routes.`, error);
  }

  // 2026-12-17: the live JED and MED pages (the Umrah owner pages) showed "Currently mapping
  // custom routes" because the build got no rows from the database. For these two airports
  // the list falls back to the static route pages, which all exist under /routes/.
  type AirportRouteLink = { id: string; slug: string; fromCity: string; toCity: string };
  let routeLinks: AirportRouteLink[] = airportRoutes.map((r) => ({ id: String(r.id), slug: r.slug, fromCity: r.fromCity, toCity: r.toCity }));
  const staticSlugs = STATIC_AIRPORT_ROUTES[airportKey];
  if (routeLinks.length === 0 && staticSlugs) {
    routeLinks = staticSlugs
      .map((s) => ROUTES_DATA.find((r) => r.slug === s))
      .filter((r): r is NonNullable<typeof r> => Boolean(r))
      .map((r) => ({ id: r.slug, slug: r.slug, fromCity: r.fromCity, toCity: r.toCity }));
  }

  return (
    <div className="min-h-screen bg-[#FAFAF7] text-[#1C1C1C] pb-24">
      <JsonLd
        data={airportTaxiServiceSchema({
          airportName: airportData.name,
          iataCode: airportData.code,
          path: `/airports/${airportKey}`,
          description: airportData.description,
        })}
      />
      {airportData.faqs && airportData.faqs.length > 0 && (
        <JsonLd data={faqSchema(airportData.faqs)} />
      )}
      <Breadcrumbs
        items={[
          { name: "Home", href: "/" },
          { name: "Airport Transfers", href: "/services/airport-transfers" },
          { name: `${airportData.code} Airport`, href: `/airports/${airportKey}` },
        ]}
      />
      {/* ─── HERO ─────────────────────────────────────────────────── */}
      <section className="relative pt-32 pb-20 overflow-hidden border-b border-[#C9A84C]/10">
        <div className="absolute inset-0 z-0">
          <Image
            src={airportData.image}
            alt={slug === "prince-mohammad-madinah" || slug === "jizan-regional" ? "Illustration of private cars collecting passengers outside an airport terminal at sunset" : airportData.name}
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#FAFAF7] via-[#FAFAF7]/50 to-[#FAFAF7]/15" />
        </div>

        <div className="section-container relative z-10 max-w-5xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#C9A84C]/30 bg-[#C9A84C]/20 backdrop-blur-sm px-4 py-1.5 text-[0.65rem] font-bold uppercase tracking-[0.2em] text-[#16A34A] mb-6">
            <PlaneLanding className="h-3 w-3" /> Airport Transfer
          </span>
          <h1 className="font-heading text-4xl md:text-5xl font-bold leading-tight mb-2">
            Taxi Service from <br />
            <span className="text-[#16A34A]">{airportData.h1Name ?? airportData.name}</span>
          </h1>
          <p className="text-[#C9A84C] text-lg tracking-widest font-bold mb-6">
            {airportData.h1Name ? `${airportData.name} · ` : ""}{airportData.code} - {airportData.nameAr}
          </p>
          <p className="max-w-2xl text-sm md:text-base text-[#6B7280] leading-relaxed">
            {airportData.description}
          </p>

          <div className="mt-8 flex flex-col sm:flex-row gap-3">
            <a
              href={`https://wa.me/${contactConfig.whatsappNumber}?text=${encodeURIComponent(`Salam, I need an airport taxi from ${airportData.name} (${airportData.code}). My destination and arrival time are:`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary btn-lg"
            >
              <MessageCircle className="h-4 w-4" />
              Get Fare on WhatsApp
            </a>
            <Link
              href={`/book?pickup=${encodeURIComponent(airportData.name)}`}
              className="btn btn-secondary btn-lg"
            >
              <Car className="h-4 w-4" />
              Book Airport Pickup
            </Link>
          </div>
        </div>
      </section>

      <div className="section-container max-w-5xl mt-16 grid grid-cols-1 lg:grid-cols-3 gap-12">
        {/* ─── MAIN CONTENT ───────────────────────────────────────── */}
        <div className="lg:col-span-2 space-y-16">

          {/* Quick Answer (above-the-fold AI/snippet signal) */}
          {airportData.tldr && (
            <TLDRSummary answer={airportData.tldr} facts={airportData.tldrFacts} />
          )}

          {/* Riyadh Airport (RUH) — on-page lead form, highest-impression airport page site-wide */}
          {slug === "king-khalid-riyadh" && (
            <section className="rounded-3xl border border-[#16A34A]/15 bg-white p-6 sm:p-7 shadow-sm">
              <div className="mb-5 space-y-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C9A84C]/10 border border-[#C9A84C]/30 px-3 py-1 text-[0.65rem] font-bold uppercase tracking-wider text-[#16A34A]">
                  <Car className="h-3.5 w-3.5" /> Private Airport Transfer Quote
                </span>
                <h2 className="font-heading text-2xl font-bold text-[#1C1C1C]">
                  Get your Riyadh Airport (RUH) transfer quote
                </h2>
                <p className="text-xs sm:text-sm text-[#6B7280] leading-relaxed max-w-xl">
                  Fill a few details and we confirm your fixed fare on WhatsApp — a pre-booked private transfer from King Khalid International Airport with meet &amp; greet at arrivals and flight tracking.
                </p>
              </div>
              <WhatsAppQuoteForm defaultPickup="Riyadh Airport (RUH)" defaultDropoff="Riyadh hotel" />
            </section>
          )}

          {/* Madinah Airport (MED) — on-page lead form + Umrah group Path B */}
          {slug === "prince-mohammad-madinah" && (
            <>
              <section className="rounded-3xl border border-[#16A34A]/15 bg-white p-6 sm:p-7 shadow-sm">
                <div className="mb-5 space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C9A84C]/10 border border-[#C9A84C]/30 px-3 py-1 text-[0.65rem] font-bold uppercase tracking-wider text-[#16A34A]">
                    <Car className="h-3.5 w-3.5" /> Private Airport Transfer Quote
                  </span>
                  <h2 className="font-heading text-2xl font-bold text-[#1C1C1C]">
                    Get your Madinah Airport (MED) transfer quote
                  </h2>
                  <p className="text-xs sm:text-sm text-[#6B7280] leading-relaxed max-w-xl">
                    Fill a few details and we confirm your fixed fare on WhatsApp — a pre-booked private transfer from Prince Mohammad Bin Abdulaziz Airport (MED) with meet &amp; greet at arrivals and flight tracking.
                  </p>
                </div>
                <WhatsAppQuoteForm defaultPickup="Madinah Airport (MED)" defaultDropoff="Madinah hotel" />
              </section>

              <section className="rounded-3xl border border-[#16A34A]/15 bg-[#0F172A] p-8 text-white shadow-sm">
                <div className="max-w-2xl space-y-4">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15]/15 border border-[#FACC15]/30 px-3 py-1 text-[0.65rem] font-bold uppercase tracking-wider text-[#FACC15]">
                    Umrah Group &amp; Family Transfer
                  </span>
                  <h2 className="font-heading text-2xl font-bold">Arriving at MED as a family or Umrah group?</h2>
                  <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                    For families and groups we arrange a full-size SUV or van so everyone travels together with their luggage — one vehicle and one chauffeur from Madinah Airport (MED) to your hotel near Masjid an-Nabawi. Meet &amp; greet at arrivals, flight tracking, and help with bags.
                  </p>
                  <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                    Organising for an Umrah group or through a travel agency? Send your arrival details and party size and we&apos;ll put together the transfers with one point of contact and a written quote.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <a
                      href={`https://wa.me/${contactConfig.whatsappNumber}?text=${encodeURIComponent(
                        `Salam! Madinah Airport (MED) transfer.\n• Flight no. & arrival time: \n• Destination (hotel / city): \n• Passengers (adults / children): \n• Luggage: \n• Vehicle (Sedan / SUV / Van): `,
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-primary"
                    >
                      <MessageCircle className="h-4 w-4 text-[#FACC15]" />
                      Group transfer on WhatsApp
                    </a>
                    <a
                      href={`mailto:${contactConfig.email}?subject=${encodeURIComponent(
                        "Umrah group transfer RFQ — Madinah Airport (MED)",
                      )}&body=${encodeURIComponent(
                        `Hello Taxi Saudi Arabia team,\n\nWe'd like a written quote for Umrah airport transfers from Madinah Airport (MED).\n\n• Agency / group name: \n• Contact name: \n• Arrival date & flight number: \n• Number of pilgrims (adults / children): \n• Luggage: \n• Vehicle(s) needed (SUV / Van): \n• Destination hotel: \n\nPlease confirm a fixed fare before booking.\n\nThank you.`,
                      )}`}
                      className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/5 px-6 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/15 transition-all"
                    >
                      <ExternalLink className="h-4 w-4 text-[#FACC15]" />
                      Email a group enquiry
                    </a>
                  </div>
                </div>
              </section>
            </>
          )}

          {slug === "prince-mohammad-madinah" && <MedAirportExtras />}

          {/* Riyadh Airport (RUH) — on-page lead form + corporate/delegation Path B.
              GSC (2026-09-19): 585 impressions / 2 clicks / pos 17.5 across a 12-query
              RUH-terminal cluster — highest-impression airport page with no prior
              lead-capture treatment. */}
          {slug === "king-khalid-riyadh" && (
            <>
              <section className="rounded-3xl border border-[#16A34A]/15 bg-white p-6 sm:p-7 shadow-sm">
                <div className="mb-5 space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C9A84C]/10 border border-[#C9A84C]/30 px-3 py-1 text-[0.65rem] font-bold uppercase tracking-wider text-[#16A34A]">
                    <Car className="h-3.5 w-3.5" /> Private Airport Transfer Quote
                  </span>
                  <h2 className="font-heading text-2xl font-bold text-[#1C1C1C]">
                    Get your Riyadh Airport (RUH) transfer quote
                  </h2>
                  <p className="text-xs sm:text-sm text-[#6B7280] leading-relaxed max-w-xl">
                    Fill a few details and we confirm your fixed fare on WhatsApp — a pre-booked private transfer from King Khalid International Airport (RUH), with meet &amp; greet at arrivals and flight tracking.
                  </p>
                </div>
                <WhatsAppQuoteForm defaultPickup="Riyadh Airport (RUH)" defaultDropoff="Riyadh hotel" />
              </section>

              <section className="rounded-3xl border border-[#16A34A]/15 bg-[#0F172A] p-8 text-white shadow-sm">
                <div className="max-w-2xl space-y-4">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15]/15 border border-[#FACC15]/30 px-3 py-1 text-[0.65rem] font-bold uppercase tracking-wider text-[#FACC15]">
                    <Briefcase className="h-3.5 w-3.5" /> Corporate &amp; Delegation Travel
                  </span>
                  <h2 className="font-heading text-2xl font-bold">Business travel to KAFD, Olaya or the Diplomatic Quarter?</h2>
                  <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                    For executives and delegations arriving at RUH we run executive sedans and full-size SUVs with professional chauffeurs — meet &amp; greet at your terminal, flight tracking, and a direct transfer to KAFD, Olaya or the Diplomatic Quarter. Regular staff arrivals can run on a single account with one point of contact.
                  </p>
                  <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                    Corporate invoicing can be arranged through our sister company. Send your company name, VAT number and PO reference with your enquiry and we&apos;ll confirm invoicing details before the booking is finalised.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <a
                      href={`https://wa.me/${contactConfig.whatsappNumber}?text=${encodeURIComponent(
                        `Salam! Corporate transfer enquiry — Riyadh Airport (RUH).\n• Company: \n• Flight no. & arrival time: \n• Terminal: \n• Destination (KAFD / Olaya / hotel): \n• Passengers: \n• Vehicle (Executive sedan / SUV / Van): \n• Invoicing needed (VAT / PO)? : `,
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-primary"
                    >
                      <MessageCircle className="h-4 w-4 text-[#FACC15]" />
                      Corporate quote on WhatsApp
                    </a>
                    <a
                      href={`mailto:${contactConfig.email}?subject=${encodeURIComponent(
                        "Corporate transfer RFQ — Riyadh Airport (RUH)",
                      )}&body=${encodeURIComponent(
                        `Hello Taxi Saudi Arabia team,\n\nWe'd like a written quote for corporate airport transfers from King Khalid International Airport (RUH).\n\n• Company name: \n• Contact name & role: \n• Flight no. & arrival date/time: \n• Destination (KAFD / Olaya / Diplomatic Quarter / hotel): \n• Passengers: \n• Vehicle preference (Executive sedan / SUV / Van): \n• VAT number: \n• PO reference: \n\nPlease confirm invoicing details and a fixed fare before booking.\n\nThank you.`,
                      )}`}
                      className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/5 px-6 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/15 transition-all"
                    >
                      <Briefcase className="h-4 w-4 text-[#FACC15]" />
                      Email our corporate desk
                    </a>
                  </div>
                  <p className="pt-1">
                    <Link href="/services/corporate" className="text-[#FACC15] text-xs font-bold hover:underline">
                      See corporate &amp; business transport &rarr;
                    </Link>
                  </p>
                </div>
              </section>
            </>
          )}

          {/* Every other airport page: lead form (RUH, MED and Red Sea have their own). */}
          {!["king-khalid-riyadh", "prince-mohammad-madinah", "red-sea"].includes(slug) && (
            <section id="airport-quote" className="rounded-3xl border border-[#16A34A]/15 bg-white p-6 sm:p-7 shadow-sm">
              <h2 className="font-heading text-2xl font-bold text-[#1C1C1C] mb-1.5">Request a {airportData.code} transfer quote</h2>
              <p className="text-sm text-[#6B7280] leading-relaxed mb-5">Send your flight, destination, passengers and bags. We confirm one fare for the vehicle on WhatsApp, with meet &amp; greet at arrivals.</p>
              <WhatsAppQuoteForm defaultPickup={`${airportData.name} (${airportData.code})`} />
            </section>
          )}

          {/* How your airport transfer works */}
          <section className="surface-tint rounded-3xl p-6 sm:p-8 border border-[#16A34A]/10">
            <ProcessTimeline
              heading={`How your ${airportData.code} airport transfer works`}
              intro="A pre-booked private transfer from the moment you land — no taxi queue, no haggling, a fixed fare agreed before you travel."
              steps={[
                { title: "Book & share your flight", desc: "Send your arrival details and flight number when you book — we check it before pickup so your driver is there even if your flight shifts.", icon: PlaneLanding },
                { title: "Meet on arrival", desc: "Your English- and Arabic-speaking driver meets you at arrivals and helps with your luggage to the vehicle.", icon: CheckCircle2 },
                { title: "Settle into your vehicle", desc: "Travel in a clean, well-maintained sedan, SUV or van matched to your group and luggage.", icon: Car },
                { title: "Door-to-door transfer", desc: "Go straight to your hotel or destination at a fixed fare agreed in advance — no meter, no surge.", icon: MapPin },
              ]}
            />
          </section>

          {/* Available Routes */}
          <section>
            <h2 className="font-heading text-3xl font-bold mb-8">Taxi Routes from {airportData.name} ({airportData.code})</h2>
            {routeLinks.length > 0 ? (
              <div className="grid gap-4">
                {routeLinks.map((route) => (
                  <Link href={`/routes/${route.slug}`} key={route.id} className="group flex flex-col md:flex-row md:items-center justify-between p-5 rounded-2xl bg-white border border-[#16A34A]/12 hover:border-[#16A34A]/35 transition-colors">
                    <div className="flex items-center gap-4 mb-4 md:mb-0">
                      <div className="font-bold">{route.fromCity}</div>
                      <ArrowRight className="h-4 w-4 text-[#C9A84C]" />
                      <div className="font-bold">{route.toCity}</div>
                    </div>
                    <div className="flex items-center justify-between md:gap-6">
                      <div className="text-right">
                        <p className="text-[0.6rem] text-[#6B7280] uppercase font-bold">Starting from</p>
                        <p className="text-[#C9A84C] font-bold">On WhatsApp</p>
                      </div>
                      <div className="bg-[#C9A84C]/10 text-[#C9A84C] rounded-full p-2 group-hover:bg-[#16A34A] group-hover:text-white transition-colors">
                        <ArrowRight className="h-4 w-4" />
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-[#6B7280]">Currently mapping custom routes for this airport. Please contact us for a quote.</p>
            )}
            <div className="mt-6">
              <Link href="/routes" className="text-[#C9A84C] text-sm font-bold hover:underline">View all Kingdom-wide routes &rarr;</Link>
            </div>
          </section>

          {/* Local Tips */}
          {airportData.tips.length > 0 && (
            <section className="bg-white border border-[#16A34A]/12 rounded-3xl p-8">
              <h2 className="font-heading text-2xl font-bold mb-6 text-[#1C1C1C]">Transfer Tips for {airportData.code} Airport</h2>
              <ul className="space-y-4">
                {airportData.tips.map((tip, idx) => (
                  <li key={idx} className="flex gap-4">
                    <CheckCircle2 className="h-5 w-5 text-[#C9A84C] shrink-0 mt-0.5" />
                    <p className="text-sm text-[#6B7280]">{tip}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* FAQs (FAQPage schema injected above) */}
          {airportData.faqs && airportData.faqs.length > 0 && (
            <section>
              <h2 className="font-heading text-2xl font-bold mb-6 flex items-center gap-3">
                <HelpCircle className="text-[#C9A84C]" />
                Frequently Asked Questions
              </h2>
              <div className="space-y-4">
                {airportData.faqs.map((faq, idx) => (
                  <div key={idx} className="border border-[#16A34A]/12 rounded-2xl p-6 bg-white">
                    <h3 className="font-bold text-base mb-2 text-[#1C1C1C]">{faq.question}</h3>
                    <p className="text-sm text-[#6B7280] leading-relaxed">{faq.answer}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Related Links — internal cross-links to verified route + fleet pages */}
          {airportData.relatedLinks && airportData.relatedLinks.length > 0 && (
            <section className="bg-white border border-[#16A34A]/12 rounded-3xl p-8">
              <h2 className="font-heading text-2xl font-bold mb-6 flex items-center gap-3">
                <ExternalLink className="text-[#C9A84C] h-5 w-5" />
                Related Routes & Vehicles
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {airportData.relatedLinks.map((link, idx) => (
                  <Link
                    key={idx}
                    href={link.href}
                    className="group flex items-center gap-2 text-sm text-[#6B7280] hover:text-[#16A34A] transition-colors p-2 rounded-lg hover:bg-[#F0FDF4]"
                  >
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#C9A84C]/60 group-hover:text-[#16A34A] transition-colors" />
                    {link.label}
                  </Link>
                ))}
              </div>
            </section>
          )}

        </div>

        {/* ─── SIDEBAR ────────────────────────────────────────────── */}
        <div className="lg:col-span-1 space-y-8">
          
          {/* Terminals */}
          {airportData.terminals.length > 0 && (
            <div className="bg-white border border-[#16A34A]/12 rounded-3xl p-6">
              <h3 className="font-heading text-xl font-bold mb-6 flex items-center gap-2">
                <Building2 className="text-[#C9A84C] h-5 w-5" /> Terminals
              </h3>
              <div className="space-y-4">
                {airportData.terminals.map((term, idx) => (
                  <div key={idx} className="border-b border-[#C9A84C]/10 pb-4 last:border-0 last:pb-0">
                    <div className="text-sm font-bold text-[#1C1C1C] mb-1">{term.name}</div>
                    <p className="text-[0.7rem] text-[#6B7280]">{term.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* FAQ Schema Placeholder (Blueprint requirement) */}
          <div className="bg-white border border-[#16A34A]/15 shadow-lg rounded-3xl p-6 relative overflow-hidden">
            <div className="absolute -right-4 -top-4 opacity-10 text-[#C9A84C]">
              <PlaneLanding className="h-32 w-32" />
            </div>
            <div className="relative z-10">
              <span className="text-[0.6rem] uppercase tracking-widest text-[#C9A84C] font-bold">Included</span>
              <h3 className="font-heading text-xl font-bold mt-1 mb-2">Meet & Greet</h3>
              <p className="text-xs text-[#6B7280] mb-6 leading-relaxed">
                Your driver meets you at arrivals. We track your flight for delays. 15–30 minutes of free waiting time included.
              </p>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
