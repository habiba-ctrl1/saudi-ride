export const revalidate = 86400; // static + refresh daily (was force-dynamic = ~16s server render on every request)

import { DEFAULT_OG_IMAGES } from "@/lib/og";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { ROUTES_DATA } from "@/lib/data/routes";
import { DISTANCE_GUIDES } from "@/lib/data/distances";
import { Metadata } from "next";
import { MapPin, Clock, ArrowRight, CheckCircle2, ShieldCheck, Car, HelpCircle, AlertTriangle, ChevronRight, Phone, MessageSquare, Plane, UserCheck, Compass, Users, Briefcase, Navigation, Coffee } from "lucide-react";
import Link from "next/link";
import { contactConfig } from "@/lib/config/contact";
import { QassimAirportSections } from "@/components/routes/QassimAirportSections";
import { HolyCitySections } from "@/components/routes/HolyCitySections";
import { JeddahMadinahSections } from "@/components/routes/JeddahMadinahSections";
import Image from "next/image";
import { RouteJourney } from "@/components/visual/RouteJourney";
import { breadcrumbSchema, faqSchema, speakableSchema, SITE } from "@/lib/schema";
import { TLDRSummary } from "@/components/seo/TLDRSummary";
import { RouteAnswersSection } from "@/components/routes/RouteAnswersSection";
import { RouteFromPrice } from "@/components/routes/RouteFromPrice";
import { withPriceFact, withPriceFaq } from "@/lib/data/route-from-prices";
import { RouteRelatedLinks } from "@/components/seo/RouteRelatedLinks";
import WhatsAppQuoteForm from "@/components/booking/WhatsAppQuoteForm";
import { fleetCapacity } from "@/lib/fleet-data";
import { KuwaitRouteSections, type KuwaitRouteConfig } from "@/components/seo/KuwaitRouteSections";
import { credentials, hasCredential } from "@/lib/config/credentials";
import { AR_ROUTE_SLUGS } from "@/lib/config/i18n";
import { getCorridorForRoute, crossBorderWhatsAppText, placeWithCountry } from "@/lib/data/cross-border";
import { CrossBorderRouteSections } from "@/components/cross-border/CrossBorderRouteSections";
import { CrossBorderRoutePage } from "@/components/cross-border/CrossBorderRoutePage";
import { AirportTransferSection } from "@/components/seo/AirportTransferSection";
import { airportView } from "@/lib/data/riyadh-airport-view";
import { CROSS_BORDER_ROUTE_PAGES } from "@/lib/data/cross-border-route-pages";
import { RedSeaAlulaRouteSection, AlulaRouteNav } from "@/components/location/cluster/CrossDestination";
import { MAKKAH_ROUTE_META, MAKKAH_CLUSTER_ROUTE_SLUGS } from "@/lib/data/makkah-cluster";
import { MAKKAH_ROUTE_CONTENT } from "@/lib/data/makkah-route-content";
import { TAIF_ROUTE_PAGES } from "@/lib/data/taif-routes";
import { TaifRouteLinks, TAIF_LINKED_SLUGS } from "@/components/location/cluster/TaifRouteLinks";
import { MakkahRouteDetails } from "@/components/location/cluster/MakkahRouteLinks";
import { MakkahRouteLinks } from "@/components/location/cluster/MakkahRouteLinks";
import { MadinahRouteLinks, MadinahRouteJourney } from "@/components/location/cluster/MadinahRouteLinks";
import { MADINAH_CLUSTER_ROUTE_SLUGS } from "@/lib/data/madinah-cluster";
import RedSeaRoutePage from "@/components/location/cluster/RedSeaRoutePage";
import { RSI_ROUTE_PAGES } from "@/lib/data/red-sea-cluster";
import { SOUTHERN_ROUTE_PAGES } from "@/lib/data/southern-cluster";
import SouthernRoutePage from "@/components/location/cluster/SouthernRoutePage";
import { JEDDAH_INTERCITY_ROUTE_PAGES } from "@/lib/data/jeddah-intercity";

interface PageProps {
  params: Promise<{
    slug: string;
  }>;
}

// Pre-render every route page at build time so they load instantly and get
// indexed reliably (previously each one server-rendered on every request).
export function generateStaticParams() {
  return ROUTES_DATA.map((r) => ({ slug: r.slug }));
}

// Generic fallback FAQs for routes without bespoke content.
const DEFAULT_FAQS = [
  {
    question: "Can I modify my pickup time?",
    answer: "Yes, you can modify your pickup time up to 12 hours before the scheduled transfer without any penalty. Just contact our support team.",
  },
  {
    question: "Are there stops allowed during the trip?",
    answer: "Brief rest stops for prayer or refreshments are absolutely fine and included in long-distance trips. For extensive detours, please request a custom quote.",
  },
];

// Routes that receive the full lead-conversion pass: an on-page WhatsApp quote
// form (pre-filled with the route), an easy structured hero prefill, and a
// mobile sticky CTA. Add a slug + its copy here to enable it — no other route
// is affected. Path B (corporate vs heritage) is handled by separate per-slug
// blocks in the body since the buyer differs by route.
const ALULA_NAV_SLUGS = ["alula-to-madinah","madinah-to-alula","alula-to-riyadh","riyadh-to-alula","alula-to-jeddah","jeddah-to-alula","alula-to-neom","neom-to-alula","alula-to-amaala","amaala-to-alula","alula-to-red-sea-airport","red-sea-airport-to-alula"];

const LEAD_FORM_CONFIG: Record<string, { heading: string; blurb: string; pickup: string; dropoff: string }> = {
  // Dammam Airport ↔ Bahrain (added 2026-10-03 — GSC 10-01 demand, see
  // seo/page-log.md). Distance from ROUTES_DATA (OSRM-measured).
  "riyadh-to-al-qassim-airport": {
    heading: "Get a Riyadh to Al Qassim Airport (ELQ) quote",
    blurb:
      "Send your Riyadh pickup address, date, passengers and luggage — we check availability and confirm one fare for the whole vehicle on WhatsApp. About 375 km, roughly 3.5 hours; one-way or return.",
    pickup: "Riyadh",
    dropoff: "Prince Naif bin Abdulaziz International Airport (ELQ)",
  },
  "riyadh-to-taif": {
    heading: "Get a Riyadh-to-Taif quote",
    blurb:
      "Send your Riyadh pickup address, date and passengers — we confirm one fixed fare for the whole car on WhatsApp. Door to door, about 785 km, with rest and prayer stops when you ask.",
    pickup: "Riyadh",
    dropoff: "Taif",
  },
  "riyadh-to-dammam": {
    heading: "Get your Riyadh to Dammam quote",
    blurb:
      "Fill a few details and we confirm your fixed fare on WhatsApp — a private, door-to-door transfer with a professional chauffeur. No meter, no surge.",
    pickup: "Riyadh",
    dropoff: "Dammam",
  },
  "dammam-to-makkah": {
    heading: "Get your Dammam to Makkah quote",
    blurb:
      "Tell us where in Dammam, Al Khobar or Dhahran to collect you and which Makkah hotel you are going to. We confirm one fixed fare on WhatsApp before you book.",
    pickup: "Dammam",
    dropoff: "Makkah",
  },
  "riyadh-to-abha": {
    heading: "Get your Riyadh to Abha quote",
    blurb:
      "Send your Riyadh pickup, where in Abha or Asir you are going (Abha city, Khamis Mushait, Al Soudah), the date, and how many people and bags. We confirm one fixed fare for the whole car on WhatsApp before you book.",
    pickup: "Riyadh",
    dropoff: "Abha",
  },
  // Added 2026-12-19 (Riyadh plan).
  "riyadh-to-albaha": {
    heading: "Get your Riyadh to Al Baha quote",
    blurb:
      "Send your Riyadh pickup, the town or hotel in the Al Baha region, the date, and how many people and bags. We confirm one fixed fare for the whole car on WhatsApp before you book.",
    pickup: "Riyadh",
    dropoff: "Al Baha",
  },
  "riyadh-to-hafar-al-batin": {
    heading: "Get your Riyadh to Hafar Al Batin quote",
    blurb:
      "Send your Riyadh pickup, your address in Hafar Al Batin, the date, and whether you need the car back. We confirm one fixed fare on WhatsApp before you book.",
    pickup: "Riyadh",
    dropoff: "Hafar Al Batin",
  },
  "riyadh-to-arar": {
    heading: "Get your Riyadh to Arar quote",
    blurb:
      "Send your Riyadh pickup, your address in Arar, the date and your preferred departure time, and how many people and bags. We confirm one fixed fare on WhatsApp before you book.",
    pickup: "Riyadh",
    dropoff: "Arar",
  },
  "riyadh-to-sakaka": {
    heading: "Get your Riyadh to Sakaka quote",
    blurb:
      "Send your Riyadh pickup, your address in Sakaka or elsewhere in Al Jouf, the date, and how many people and bags. We confirm one fixed fare on WhatsApp before you book.",
    pickup: "Riyadh",
    dropoff: "Sakaka",
  },
  "riyadh-to-alkharj": {
    heading: "Get your Riyadh to Al Kharj quote",
    blurb:
      "Send your Riyadh pickup, your address in Al Kharj, the time, and whether you want a same-day return. We confirm one fixed fare on WhatsApp before you book.",
    pickup: "Riyadh",
    dropoff: "Al Kharj",
  },
  "riyadh-to-muscat": {
    heading: "Get your Riyadh to Muscat quote",
    blurb:
      "Send your Riyadh pickup, your address in Muscat, the date, every passenger's nationality and how many bags. We confirm the route, the border plan and one fixed fare on WhatsApp before you book.",
    pickup: "Riyadh",
    dropoff: "Muscat",
  },
  // Added 2026-12-19 (Dammam plan).
  "dammam-to-jubail": {
    heading: "Get your Dammam to Jubail quote",
    blurb:
      "Send your Dammam, Al Khobar or Dhahran pickup, where in Jubail you are going (Jubail City, Industrial City or a site gate), the time, and whether you need a return. We confirm one fixed fare on WhatsApp before you book.",
    pickup: "Dammam",
    dropoff: "Jubail",
  },
  "jubail-to-dammam": {
    heading: "Get your Jubail to Dammam quote",
    blurb:
      "Send your pickup in Jubail (home, camp, hotel or site gate), your address in Dammam, Al Khobar or Dhahran, the time, and whether you need a return. We confirm one fixed fare on WhatsApp before you book.",
    pickup: "Jubail",
    dropoff: "Dammam",
  },
  "dammam-to-madinah": {
    heading: "Get your Dammam to Madinah quote",
    blurb:
      "Send your pickup in Dammam, Al Khobar or Dhahran, your hotel in Madinah, the date, and how many people and bags. We confirm one fixed fare for the whole car on WhatsApp before you book.",
    pickup: "Dammam",
    dropoff: "Madinah",
  },
  "jeddah-to-albaha": {
    heading: "Get your Jeddah to Al Baha quote",
    blurb:
      "Send your pickup in Jeddah, your address or hotel in Al Baha, the date, and how many people and bags. We confirm one fixed fare for the whole car on WhatsApp before you book.",
    pickup: "Jeddah",
    dropoff: "Al Baha",
  },
  "jeddah-to-rabigh": {
    heading: "Get your Jeddah to Rabigh quote",
    blurb:
      "Send your pickup in Jeddah, where you are going (Rabigh, Thuwal or King Abdullah Economic City), the date, and whether you need a return the same day. We confirm one fixed fare for the whole car on WhatsApp before you book.",
    pickup: "Jeddah",
    dropoff: "Rabigh",
  },
  "jeddah-to-hail": {
    heading: "Get your Jeddah to Hail quote",
    blurb:
      "Send your pickup in Jeddah, your address in Hail, the date, how many people and bags, and whether you want an overnight stop on the way. We confirm the plan and one fixed fare on WhatsApp before you book.",
    pickup: "Jeddah",
    dropoff: "Hail",
  },
  "jeddah-to-najran": {
    heading: "Get your Jeddah to Najran quote",
    blurb:
      "Send your pickup in Jeddah, your address in Najran, the date, how many people and bags, and whether you want to split the drive over two days. We confirm the plan and one fixed fare on WhatsApp before you book.",
    pickup: "Jeddah",
    dropoff: "Najran",
  },
  "dammam-to-abha": {
    heading: "Get your Dammam to Abha quote",
    blurb:
      "Send your Eastern Province pickup, where in Asir you are going (Abha city, Khamis Mushait or Al Soudah), the date, and how many people and bags. We confirm one fixed fare for the whole car on WhatsApp before you book.",
    pickup: "Dammam",
    dropoff: "Abha",
  },
  "dammam-to-taif": {
    heading: "Get your Dammam to Taif quote",
    blurb:
      "Send your pickup in Dammam, Al Khobar or Dhahran, your address or hotel in Taif, the date, and how many people and bags. We confirm one fixed fare for the whole car on WhatsApp before you book.",
    pickup: "Dammam",
    dropoff: "Taif",
  },
  "dammam-to-tabuk": {
    heading: "Get your Dammam to Tabuk quote",
    blurb:
      "Send your Eastern Province pickup, your address in Tabuk, the date, how many people and bags, and whether you want an overnight stop on the way. We confirm the plan and one fixed fare on WhatsApp before you book.",
    pickup: "Dammam",
    dropoff: "Tabuk",
  },
  "dammam-to-hafar-al-batin": {
    heading: "Get your Dammam to Hafar Al Batin quote",
    blurb:
      "Send your pickup in Dammam, Al Khobar or Dhahran, your address in Hafar Al Batin or King Khalid Military City, the date, and whether you need the car back. We confirm one fixed fare on WhatsApp before you book.",
    pickup: "Dammam",
    dropoff: "Hafar Al Batin",
  },
  "buraydah-to-riyadh": {
    heading: "Get your Buraydah to Riyadh quote",
    blurb:
      "Send your pickup in Buraydah, Unaizah or at Qassim airport, your Riyadh address or flight, the date, and whether you need the car back the same day. We confirm one fixed fare on WhatsApp before you book.",
    pickup: "Buraydah",
    dropoff: "Riyadh",
  },
  "dammam-to-alahsa": {
    heading: "Get your Dammam to Al Ahsa quote",
    blurb:
      "Send your pickup in Dammam, Al Khobar, Dhahran or at Dammam airport, your address in Hofuf or Mubarraz, the date, and whether you need the return. We confirm one fixed fare on WhatsApp before you book.",
    pickup: "Dammam",
    dropoff: "Al Ahsa",
  },
  "abha-to-riyadh": {
    heading: "Get your Abha to Riyadh quote",
    blurb:
      "Send your pickup in Abha, Khamis Mushait or Al Soudah, your Riyadh address or flight, the date, and how many people and bags. We confirm one fixed fare for the whole car on WhatsApp before you book.",
    pickup: "Abha",
    dropoff: "Riyadh",
  },
  "riyadh-to-tabuk": {
    heading: "Get your Riyadh to Tabuk quote",
    blurb:
      "Send your Riyadh pickup, your address in Tabuk, the date, how many people and bags, and whether you want to break the trip overnight. We confirm one fixed fare for the whole car on WhatsApp before you book.",
    pickup: "Riyadh",
    dropoff: "Tabuk",
  },
  "riyadh-to-jazan": {
    heading: "Get your Riyadh to Jazan quote",
    blurb:
      "Send your Riyadh pickup, your address in Jazan, the date, how many people and bags, and whether you want an overnight stop in Abha. We confirm one fixed fare for the whole car on WhatsApp before you book.",
    pickup: "Riyadh",
    dropoff: "Jazan",
  },
  "jeddah-to-tabuk": {
    heading: "Get your Jeddah to Tabuk quote",
    blurb:
      "Send your Jeddah pickup or flight, your address in Tabuk, the date, how many people and bags, and whether you want an overnight stop. We confirm one fixed fare for the whole car on WhatsApp before you book.",
    pickup: "Jeddah",
    dropoff: "Tabuk",
  },
  "hail-to-riyadh": {
    heading: "Get your Hail to Riyadh quote",
    blurb:
      "Send your pickup in Hail, your Riyadh address or flight, the date, and how many people and bags. We confirm one fixed fare for the whole car on WhatsApp before you book.",
    pickup: "Hail",
    dropoff: "Riyadh",
  },
  "alahsa-to-riyadh": {
    heading: "Get your Al Ahsa to Riyadh quote",
    blurb:
      "Send your pickup in Hofuf or Mubarraz, your Riyadh address or flight, the date, and whether you need the car back the same day. We confirm one fixed fare on WhatsApp before you book.",
    pickup: "Al Ahsa",
    dropoff: "Riyadh",
  },
  "taif-to-jeddah": {
    heading: "Get your Taif to Jeddah quote",
    blurb:
      "Send your pickup in Taif, Al Hada or Al Shafa, your Jeddah address or flight, the date, and how many people and bags. We confirm one fixed fare for the whole car on WhatsApp before you book.",
    pickup: "Taif",
    dropoff: "Jeddah",
  },
  "tabuk-to-madinah": {
    heading: "Get your Tabuk to Madinah quote",
    blurb:
      "Send your pickup in Tabuk, your hotel in Madinah or your flight, the date, and how many people and bags. We confirm one fixed fare for the whole car on WhatsApp before you book.",
    pickup: "Tabuk",
    dropoff: "Madinah",
  },
  "riyadh-to-yanbu": {
    heading: "Get your Riyadh to Yanbu quote",
    blurb:
      "Send your Riyadh pickup, your address or site in Yanbu, the date, how many people and bags, and whether you want a stop in Madinah. We confirm one fixed fare for the whole car on WhatsApp before you book.",
    pickup: "Riyadh",
    dropoff: "Yanbu",
  },
  "riyadh-to-najran": {
    heading: "Get your Riyadh to Najran quote",
    blurb:
      "Send your Riyadh pickup, your address in Najran, the date, and how many people and bags. We confirm one fixed fare for the whole car on WhatsApp before you book.",
    pickup: "Riyadh",
    dropoff: "Najran",
  },
  "makkah-to-abha": {
    heading: "Get your Makkah to Abha quote",
    blurb:
      "Send your hotel in Makkah, your address in Abha, Khamis Mushait or Al Soudah, the date, and how many people and bags. We confirm one fixed fare for the whole car on WhatsApp before you book.",
    pickup: "Makkah",
    dropoff: "Abha",
  },
  "jubail-to-riyadh": {
    heading: "Get your Jubail to Riyadh quote",
    blurb:
      "Send your pickup in Jubail (camp, hotel or site gate), your Riyadh address or flight, the date and how many people and bags. We confirm one fixed fare for the whole car on WhatsApp before you book.",
    pickup: "Jubail",
    dropoff: "Riyadh",
  },
  "dammam-to-riyadh": {
    heading: "Get your Dammam to Riyadh quote",
    blurb:
      "Tell us where in Dammam, Al Khobar or Dhahran to collect you and where in Riyadh you are going. We confirm one fixed fare on WhatsApp before you book.",
    pickup: "Dammam",
    dropoff: "Riyadh",
  },
  "alkhobar-to-riyadh": {
    heading: "Get your Al Khobar to Riyadh quote",
    blurb:
      "Send your Khobar pickup point and your Riyadh address or flight. We confirm one fixed fare on WhatsApp before you book.",
    pickup: "Al Khobar",
    dropoff: "Riyadh",
  },
  "madinah-to-alula": {
    heading: "Get your Madinah to AlUla quote",
    blurb:
      "Fill a few details and we confirm your fixed fare on WhatsApp — a private, door-to-door heritage transfer with a professional chauffeur. Add waiting time or a full-day AlUla tour on request.",
    pickup: "Madinah",
    dropoff: "AlUla",
  },
  "jeddah-to-kaec": {
    heading: "Get your Jeddah to KAEC quote",
    blurb:
      "Fill a few details and we confirm your fixed fare on WhatsApp — a private, door-to-door transfer with a professional chauffeur for King Abdullah Economic City. No meter, no surge.",
    pickup: "Jeddah",
    dropoff: "KAEC",
  },
  "jeddah-airport-to-swissotel-makkah": {
    heading: "Get your airport-to-hotel transfer quote",
    blurb:
      "Fill a few details and we confirm your fixed fare on WhatsApp — a private transfer from Jeddah Airport (JED) straight to Swissotel Al Maqam Makkah, with meet & greet at arrivals and prayer or rest stops on request.",
    pickup: "Jeddah Airport (JED)",
    dropoff: "Swissotel Al Maqam Makkah",
  },
  "jeddah-to-madinah": {
    heading: "Get your Jeddah to Madinah quote",
    blurb:
      "Fill a few details and we confirm your fixed fare on WhatsApp — a private, door-to-door transfer to Madinah with a professional chauffeur, prayer and rest stops, and spacious vehicles for families and luggage.",
    pickup: "Jeddah",
    dropoff: "Madinah",
  },
  "makkah-to-madinah": {
    heading: "Get your Makkah to Madinah quote",
    blurb:
      "Fill a few details and we confirm your fixed fare on WhatsApp — a private transfer between the two Holy Cities with a professional chauffeur, prayer and rest stops, and vehicles sized for families and luggage.",
    pickup: "Makkah",
    dropoff: "Madinah",
  },
  "riyadh-to-makkah": {
    heading: "Get your Riyadh to Makkah quote",
    blurb:
      "Fill a few details and we confirm your fixed fare on WhatsApp — a private, door-to-door transfer to Makkah with a professional chauffeur, and prayer and rest stops on request.",
    pickup: "Riyadh",
    dropoff: "Makkah",
  },
  "jeddah-airport-to-makkah": {
    heading: "Get your Jeddah Airport to Makkah quote",
    blurb:
      "Fill a few details and we confirm your fixed fare on WhatsApp — a private transfer from Jeddah Airport (JED) to Makkah with meet & greet at arrivals, flight tracking, and prayer or rest stops on request.",
    pickup: "Jeddah Airport (JED)",
    dropoff: "Makkah",
  },
  "riyadh-to-jeddah": {
    heading: "Get your Riyadh to Jeddah quote",
    blurb:
      "Fill a few details and we confirm your fixed fare on WhatsApp — a private, door-to-door transfer with a professional chauffeur for the 950 km desert crossing to the Red Sea coast. No meter, no surge.",
    pickup: "Riyadh",
    dropoff: "Jeddah",
  },
  "riyadh-to-alula": {
    heading: "Get your Riyadh to AlUla quote",
    blurb:
      "Fill a few details and we confirm your fixed fare on WhatsApp — a private, door-to-door heritage transfer with a professional chauffeur for the long drive north-west to AlUla. No meter, no surge.",
    pickup: "Riyadh",
    dropoff: "AlUla",
  },
  "alula-to-madinah": {
    heading: "Get your AlUla to Madinah quote",
    blurb:
      "Send your AlUla hotel, your Madinah hotel or MED flight, and passengers — we confirm one fixed fare for the whole car on WhatsApp. About 330 km, door to door, with prayer and rest stops when you ask.",
    pickup: "AlUla",
    dropoff: "Madinah",
  },
  "alula-to-riyadh": {
    heading: "Get your AlUla to Riyadh quote",
    blurb:
      "Send your AlUla pickup, Riyadh drop-off and passengers — one fixed fare for the whole car, confirmed on WhatsApp. About 1,050 km, a full day by road with rest and prayer stops.",
    pickup: "AlUla",
    dropoff: "Riyadh",
  },
  // 2026-11-14 (Jeddah intercity sprint): these three rank on page 1 but had
  // no on-page quote form. Additive only — title, H1 and body copy untouched.
  "jeddah-to-riyadh": {
    heading: "Get your Jeddah to Riyadh quote",
    blurb:
      "Send your Jeddah pickup, Riyadh drop-off, date and passengers — we confirm one fixed fare for the whole car on WhatsApp. About 950 km and roughly 9 hours, with rest and prayer stops.",
    pickup: "Jeddah",
    dropoff: "Riyadh",
  },
  "jeddah-to-abha": {
    heading: "Get your Jeddah to Abha quote",
    blurb:
      "Send your Jeddah pickup, your Abha or Khamis Mushait address, date and passengers — one fixed fare for the whole car, confirmed on WhatsApp. About 690 km up into the Asir highlands.",
    pickup: "Jeddah",
    dropoff: "Abha",
  },
  "jeddah-to-alula": {
    heading: "Get your Jeddah to AlUla quote",
    blurb:
      "Send your Jeddah pickup or JED flight number, your AlUla hotel, date and passengers — one fixed fare for the whole car, confirmed on WhatsApp. About 700 km, door to door.",
    pickup: "Jeddah",
    dropoff: "AlUla",
  },
  "alula-to-jeddah": {
    heading: "Get your AlUla to Jeddah quote",
    blurb:
      "Send your AlUla pickup, Jeddah hotel or JED flight time, and passengers — one fixed fare for the whole car, confirmed on WhatsApp. About 700 km across the Kingdom.",
    pickup: "AlUla",
    dropoff: "Jeddah",
  },
  "amaala-to-alula": {
    heading: "Get your AMAALA to AlUla quote",
    blurb:
      "Send your AMAALA resort, your AlUla hotel and passengers — we confirm one fixed fare on WhatsApp. A long planned leg between two separate destinations, about 295 km as a planning estimate.",
    pickup: "AMAALA",
    dropoff: "AlUla",
  },
  "alula-to-amaala": {
    heading: "Get your AlUla to AMAALA quote",
    blurb:
      "Send your AlUla hotel, your AMAALA resort and passengers — we confirm one fixed fare on WhatsApp. A long planned leg between two separate destinations, about 295 km as a planning estimate.",
    pickup: "AlUla",
    dropoff: "AMAALA",
  },
  "neom-to-alula": {
    heading: "Get your NEOM to AlUla quote",
    blurb:
      "Send your NEOM pickup (NEOM Bay Airport, Sharma, Magna, Oxagon), your AlUla hotel and passengers — one fixed fare confirmed on WhatsApp. About 400 km across north-west Saudi Arabia.",
    pickup: "NEOM",
    dropoff: "AlUla",
  },
  "alula-to-neom": {
    heading: "Get your AlUla to NEOM quote",
    blurb:
      "Send your AlUla hotel, your NEOM drop-off and passengers — one fixed fare confirmed on WhatsApp. About 400 km across north-west Saudi Arabia; some NEOM sites need access clearance.",
    pickup: "AlUla",
    dropoff: "NEOM",
  },
  "red-sea-airport-to-alula": {
    heading: "Get your Red Sea Airport to AlUla quote",
    blurb:
      "Send your flight number, your AlUla hotel and passengers — we confirm one fixed fare for the whole car on WhatsApp. A private inter-destination transfer from Red Sea International Airport (RSI) to AlUla, about 260 km by road.",
    pickup: "Red Sea International Airport",
    dropoff: "AlUla",
  },
  "alula-to-red-sea-airport": {
    heading: "Get your AlUla to Red Sea Airport quote",
    blurb:
      "Send your AlUla hotel, your flight time at RSI (or your Red Sea resort) and passengers — we work the pickup back from your timing and confirm one fixed fare on WhatsApp. About 260 km by road.",
    pickup: "AlUla",
    dropoff: "Red Sea International Airport",
  },
  "red-sea-airport-to-amaala": {
    heading: "Get your Red Sea Airport to AMAALA quote",
    blurb:
      "Fill a few details and we confirm your fixed fare on WhatsApp — a private VIP transfer from Red Sea International Airport straight to AMAALA, with meet & greet at arrivals.",
    pickup: "Red Sea International Airport",
    dropoff: "AMAALA",
  },
  "red-sea-airport-to-neom": {
    heading: "Get your Red Sea Airport to NEOM quote",
    blurb:
      "Fill a few details and we confirm your fixed fare on WhatsApp — a private executive transfer from Red Sea International Airport to NEOM and NEOM Bay, with meet & greet at arrivals.",
    pickup: "Red Sea International Airport",
    dropoff: "NEOM",
  },
  "madinah-to-tabuk": {
    heading: "Get your Madinah to Tabuk quote",
    blurb:
      "Fill a few details and we confirm your fixed fare on WhatsApp — a private, door-to-door transfer with a professional chauffeur for the long drive north to Tabuk. No meter, no surge.",
    pickup: "Madinah",
    dropoff: "Tabuk",
  },
};

// Corporate (Path B) block config for business-corridor routes. The invoicing
// paragraph, button labels and /services/corporate link are shared in the JSX;
// only the heading, intro and prefills differ per route.
const CORPORATE_CONFIG: Record<string, { heading: string; intro: string; waPrefill: string; emailSubject: string; emailBody: string }> = {
  "amaala-to-alula": {
    heading: "Delegation, incentive group or project team on this route?",
    intro:
      "Groups can be quoted in writing by email — vehicles from executive sedans to coasters through our partner network, one point of contact, and a fixed fare before booking. Corporate invoicing can be arranged through our sister company.",
    waPrefill: `Salam! Group transfer — AMAALA to AlUla.\n• Company / group: \n• Date & flight no.: \n• Passengers: \n• Vehicle (Executive sedan / SUV / Van / Coaster): \n• Email (for written quote): \n• Invoice needed?: `,
    emailSubject: "Group transfer RFQ — AMAALA to AlUla",
    emailBody: `Hello Taxi Saudi Arabia team,\n\nWe'd like a written quote for a group transfer from AMAALA to AlUla.\n\n• Company / organisation: \n• Contact name & role: \n• Date & flight no./time: \n• Passengers: \n• Vehicle preference (Executive sedan / SUV / Van / Coaster): \n• Invoice needed?: \n\nPlease confirm a fixed fare before booking.\n\nThank you.`,
  },
  "alula-to-amaala": {
    heading: "Delegation, incentive group or project team on this route?",
    intro:
      "Groups can be quoted in writing by email — vehicles from executive sedans to coasters through our partner network, one point of contact, and a fixed fare before booking. Corporate invoicing can be arranged through our sister company.",
    waPrefill: `Salam! Group transfer — AlUla to AMAALA.\n• Company / group: \n• Date & flight no.: \n• Passengers: \n• Vehicle (Executive sedan / SUV / Van / Coaster): \n• Email (for written quote): \n• Invoice needed?: `,
    emailSubject: "Group transfer RFQ — AlUla to AMAALA",
    emailBody: `Hello Taxi Saudi Arabia team,\n\nWe'd like a written quote for a group transfer from AlUla to AMAALA.\n\n• Company / organisation: \n• Contact name & role: \n• Date & flight no./time: \n• Passengers: \n• Vehicle preference (Executive sedan / SUV / Van / Coaster): \n• Invoice needed?: \n\nPlease confirm a fixed fare before booking.\n\nThank you.`,
  },
  "neom-to-alula": {
    heading: "Delegation, incentive group or project team on this route?",
    intro:
      "Groups can be quoted in writing by email — vehicles from executive sedans to coasters through our partner network, one point of contact, and a fixed fare before booking. Corporate invoicing can be arranged through our sister company.",
    waPrefill: `Salam! Group transfer — NEOM to AlUla.\n• Company / group: \n• Date & flight no.: \n• Passengers: \n• Vehicle (Executive sedan / SUV / Van / Coaster): \n• Email (for written quote): \n• Invoice needed?: `,
    emailSubject: "Group transfer RFQ — NEOM to AlUla",
    emailBody: `Hello Taxi Saudi Arabia team,\n\nWe'd like a written quote for a group transfer from NEOM to AlUla.\n\n• Company / organisation: \n• Contact name & role: \n• Date & flight no./time: \n• Passengers: \n• Vehicle preference (Executive sedan / SUV / Van / Coaster): \n• Invoice needed?: \n\nPlease confirm a fixed fare before booking.\n\nThank you.`,
  },
  "alula-to-neom": {
    heading: "Delegation, incentive group or project team on this route?",
    intro:
      "Groups can be quoted in writing by email — vehicles from executive sedans to coasters through our partner network, one point of contact, and a fixed fare before booking. Corporate invoicing can be arranged through our sister company.",
    waPrefill: `Salam! Group transfer — AlUla to NEOM.\n• Company / group: \n• Date & flight no.: \n• Passengers: \n• Vehicle (Executive sedan / SUV / Van / Coaster): \n• Email (for written quote): \n• Invoice needed?: `,
    emailSubject: "Group transfer RFQ — AlUla to NEOM",
    emailBody: `Hello Taxi Saudi Arabia team,\n\nWe'd like a written quote for a group transfer from AlUla to NEOM.\n\n• Company / organisation: \n• Contact name & role: \n• Date & flight no./time: \n• Passengers: \n• Vehicle preference (Executive sedan / SUV / Van / Coaster): \n• Invoice needed?: \n\nPlease confirm a fixed fare before booking.\n\nThank you.`,
  },
  "alula-to-riyadh": {
    heading: "Delegation, incentive group or project team on this route?",
    intro:
      "Groups can be quoted in writing by email — vehicles from executive sedans to coasters through our partner network, one point of contact, and a fixed fare before booking. Corporate invoicing can be arranged through our sister company.",
    waPrefill: `Salam! Group transfer — AlUla to Riyadh.\n• Company / group: \n• Date & flight no.: \n• Passengers: \n• Vehicle (Executive sedan / SUV / Van / Coaster): \n• Email (for written quote): \n• Invoice needed?: `,
    emailSubject: "Group transfer RFQ — AlUla to Riyadh",
    emailBody: `Hello Taxi Saudi Arabia team,\n\nWe'd like a written quote for a group transfer from AlUla to Riyadh.\n\n• Company / organisation: \n• Contact name & role: \n• Date & flight no./time: \n• Passengers: \n• Vehicle preference (Executive sedan / SUV / Van / Coaster): \n• Invoice needed?: \n\nPlease confirm a fixed fare before booking.\n\nThank you.`,
  },
  "alula-to-jeddah": {
    heading: "Delegation, incentive group or project team on this route?",
    intro:
      "Groups can be quoted in writing by email — vehicles from executive sedans to coasters through our partner network, one point of contact, and a fixed fare before booking. Corporate invoicing can be arranged through our sister company.",
    waPrefill: `Salam! Group transfer — AlUla to Jeddah.\n• Company / group: \n• Date & flight no.: \n• Passengers: \n• Vehicle (Executive sedan / SUV / Van / Coaster): \n• Email (for written quote): \n• Invoice needed?: `,
    emailSubject: "Group transfer RFQ — AlUla to Jeddah",
    emailBody: `Hello Taxi Saudi Arabia team,\n\nWe'd like a written quote for a group transfer from AlUla to Jeddah.\n\n• Company / organisation: \n• Contact name & role: \n• Date & flight no./time: \n• Passengers: \n• Vehicle preference (Executive sedan / SUV / Van / Coaster): \n• Invoice needed?: \n\nPlease confirm a fixed fare before booking.\n\nThank you.`,
  },
  "alula-to-madinah": {
    heading: "Delegation, incentive group or project team on this route?",
    intro:
      "Groups can be quoted in writing by email — vehicles from executive sedans to coasters through our partner network, one point of contact, and a fixed fare before booking. Corporate invoicing can be arranged through our sister company.",
    waPrefill: `Salam! Group transfer — AlUla to Madinah.\n• Company / group: \n• Date & flight no.: \n• Passengers: \n• Vehicle (Executive sedan / SUV / Van / Coaster): \n• Email (for written quote): \n• Invoice needed?: `,
    emailSubject: "Group transfer RFQ — AlUla to Madinah",
    emailBody: `Hello Taxi Saudi Arabia team,\n\nWe'd like a written quote for a group transfer from AlUla to Madinah.\n\n• Company / organisation: \n• Contact name & role: \n• Date & flight no./time: \n• Passengers: \n• Vehicle preference (Executive sedan / SUV / Van / Coaster): \n• Invoice needed?: \n\nPlease confirm a fixed fare before booking.\n\nThank you.`,
  },
  "red-sea-airport-to-alula": {
    heading: "Delegation or incentive group moving between the Red Sea and AlUla?",
    intro:
      "Groups combining the Red Sea resorts with AlUla can be quoted in writing by email — vehicles from executive sedans to coasters through our partner network, one point of contact, and a fixed fare before booking. Corporate invoicing can be arranged through our sister company.",
    waPrefill: `Salam! Group transfer — Red Sea Airport (RSI) to AlUla.
• Company / group: 
• Date & flight no.: 
• Passengers: 
• Vehicle (Executive sedan / SUV / Van / Coaster): 
• Email (for written quote): 
• Invoice needed?: `,
    emailSubject: "Group transfer RFQ — Red Sea Airport (RSI) to AlUla",
    emailBody: `Hello Taxi Saudi Arabia team,

We'd like a written quote for a group transfer from Red Sea Airport (RSI) to AlUla.

• Company / organisation: 
• Contact name & role: 
• Date & flight no./time: 
• Passengers: 
• Vehicle preference (Executive sedan / SUV / Van / Coaster): 
• Invoice needed?: 

Please confirm a fixed fare before booking.

Thank you.`,
  },
  "alula-to-red-sea-airport": {
    heading: "Delegation or incentive group moving between the Red Sea and AlUla?",
    intro:
      "Groups combining the Red Sea resorts with AlUla can be quoted in writing by email — vehicles from executive sedans to coasters through our partner network, one point of contact, and a fixed fare before booking. Corporate invoicing can be arranged through our sister company.",
    waPrefill: `Salam! Group transfer — AlUla to Red Sea Airport (RSI).
• Company / group: 
• Date & flight no.: 
• Passengers: 
• Vehicle (Executive sedan / SUV / Van / Coaster): 
• Email (for written quote): 
• Invoice needed?: `,
    emailSubject: "Group transfer RFQ — AlUla to Red Sea Airport (RSI)",
    emailBody: `Hello Taxi Saudi Arabia team,

We'd like a written quote for a group transfer from AlUla to Red Sea Airport (RSI).

• Company / organisation: 
• Contact name & role: 
• Date & flight no./time: 
• Passengers: 
• Vehicle preference (Executive sedan / SUV / Van / Coaster): 
• Invoice needed?: 

Please confirm a fixed fare before booking.

Thank you.`,
  },
  "jeddah-airport-to-jeddah-city": {
    heading: "Executive arrival or staff transfer at King Abdulaziz Airport?",
    intro:
      "Executives, visiting teams and recurring staff movements from King Abdulaziz International Airport (JED) to Jeddah hotels and offices can be quoted in writing: executive sedans and full-size SUVs with professional chauffeurs through our partner network, with one point of contact for repeat travel.",
    waPrefill: `Salam! Corporate transfer enquiry — Jeddah Airport (JED) to Jeddah.
• Company: 
• Trip(s) & dates: 
• Passengers per trip: 
• Vehicle (Executive sedan / SUV / Van): 
• Email (for written quote): 
• Invoicing needed (VAT / PO)? : `,
    emailSubject: "Corporate transfer RFQ — Jeddah Airport (JED) to Jeddah",
    emailBody: `Hello Taxi Saudi Arabia team,

We'd like a written quote for corporate transfers: Jeddah Airport (JED) to Jeddah.

• Company name: 
• Contact name & role: 
• Trip(s) & dates: 
• Passengers per trip: 
• Vehicle preference (Executive sedan / SUV / Van): 
• VAT number: 
• PO reference: 

Please confirm invoicing details and a fixed fare before booking.

Thank you.`,
  },
  "jeddah-airport-to-kaec": {
    heading: "Business visit to King Abdullah Economic City?",
    intro:
      "For KAEC — King Abdullah Port, the Industrial Valley and business visits — arriving at King Abdulaziz International Airport (JED), we arrange executive sedans and full-size SUVs with professional chauffeurs through our partner network. Written quotes are available for single trips and recurring company travel.",
    waPrefill: `Salam! Corporate transfer enquiry — Jeddah Airport (JED) to KAEC.
• Company: 
• Trip(s) & dates: 
• Passengers per trip: 
• Vehicle (Executive sedan / SUV / Van): 
• Email (for written quote): 
• Invoicing needed (VAT / PO)? : `,
    emailSubject: "Corporate transfer RFQ — Jeddah Airport (JED) to KAEC",
    emailBody: `Hello Taxi Saudi Arabia team,

We'd like a written quote for corporate transfers: Jeddah Airport (JED) to KAEC.

• Company name: 
• Contact name & role: 
• Trip(s) & dates: 
• Passengers per trip: 
• Vehicle preference (Executive sedan / SUV / Van): 
• VAT number: 
• PO reference: 

Please confirm invoicing details and a fixed fare before booking.

Thank you.`,
  },
  "jeddah-airport-to-taif": {
    heading: "Business or delegation travel to Taif?",
    intro:
      "For executives and delegations travelling from King Abdulaziz International Airport (JED) up to Taif, we arrange executive sedans and full-size SUVs with professional chauffeurs through our partner network, with a written quote and one point of contact.",
    waPrefill: `Salam! Corporate transfer enquiry — Jeddah Airport (JED) to Taif.
• Company: 
• Trip(s) & dates: 
• Passengers per trip: 
• Vehicle (Executive sedan / SUV / Van): 
• Email (for written quote): 
• Invoicing needed (VAT / PO)? : `,
    emailSubject: "Corporate transfer RFQ — Jeddah Airport (JED) to Taif",
    emailBody: `Hello Taxi Saudi Arabia team,

We'd like a written quote for corporate transfers: Jeddah Airport (JED) to Taif.

• Company name: 
• Contact name & role: 
• Trip(s) & dates: 
• Passengers per trip: 
• Vehicle preference (Executive sedan / SUV / Van): 
• VAT number: 
• PO reference: 

Please confirm invoicing details and a fixed fare before booking.

Thank you.`,
  },
  "jeddah-to-taif": {
    heading: "Business or delegation travel to Taif?",
    intro:
      "For executives and teams travelling between Jeddah and Taif we arrange executive sedans and full-size SUVs with professional chauffeurs through our partner network. Written quotes are available for single trips and recurring travel.",
    waPrefill: `Salam! Corporate transfer enquiry — Jeddah to Taif.
• Company: 
• Trip(s) & dates: 
• Passengers per trip: 
• Vehicle (Executive sedan / SUV / Van): 
• Email (for written quote): 
• Invoicing needed (VAT / PO)? : `,
    emailSubject: "Corporate transfer RFQ — Jeddah to Taif",
    emailBody: `Hello Taxi Saudi Arabia team,

We'd like a written quote for corporate transfers: Jeddah to Taif.

• Company name: 
• Contact name & role: 
• Trip(s) & dates: 
• Passengers per trip: 
• Vehicle preference (Executive sedan / SUV / Van): 
• VAT number: 
• PO reference: 

Please confirm invoicing details and a fixed fare before booking.

Thank you.`,
  },
  "jeddah-to-yanbu": {
    heading: "Business travel between Jeddah and Yanbu?",
    intro:
      "For company travel between Jeddah and Yanbu we arrange executive sedans and full-size SUVs with professional chauffeurs through our partner network. Written quotes are available for single trips, project teams and recurring staff movements.",
    waPrefill: `Salam! Corporate transfer enquiry — Jeddah to Yanbu.
• Company: 
• Trip(s) & dates: 
• Passengers per trip: 
• Vehicle (Executive sedan / SUV / Van): 
• Email (for written quote): 
• Invoicing needed (VAT / PO)? : `,
    emailSubject: "Corporate transfer RFQ — Jeddah to Yanbu",
    emailBody: `Hello Taxi Saudi Arabia team,

We'd like a written quote for corporate transfers: Jeddah to Yanbu.

• Company name: 
• Contact name & role: 
• Trip(s) & dates: 
• Passengers per trip: 
• Vehicle preference (Executive sedan / SUV / Van): 
• VAT number: 
• PO reference: 

Please confirm invoicing details and a fixed fare before booking.

Thank you.`,
  },
  "jeddah-to-riyadh": {
    heading: "Business travel between Jeddah and Riyadh?",
    intro:
      "For executives and delegations moving between the Red Sea coast and the capital we arrange executive sedans and full-size SUVs with professional chauffeurs through our partner network. Regular company travel can run on one account with a single point of contact.",
    waPrefill: `Salam! Corporate transfer enquiry — Jeddah to Riyadh.
• Company: 
• Trip(s) & dates: 
• Passengers per trip: 
• Vehicle (Executive sedan / SUV / Van): 
• Email (for written quote): 
• Invoicing needed (VAT / PO)? : `,
    emailSubject: "Corporate transfer RFQ — Jeddah to Riyadh",
    emailBody: `Hello Taxi Saudi Arabia team,

We'd like a written quote for corporate transfers: Jeddah to Riyadh.

• Company name: 
• Contact name & role: 
• Trip(s) & dates: 
• Passengers per trip: 
• Vehicle preference (Executive sedan / SUV / Van): 
• VAT number: 
• PO reference: 

Please confirm invoicing details and a fixed fare before booking.

Thank you.`,
  },
  "riyadh-to-dammam": {
    heading: "Moving a team between Riyadh and the Eastern Province?",
    intro:
      "For the Aramco, Dhahran and Al Khobar corporate corridor we arrange executive sedans and full-size SUVs with professional chauffeurs through our partner network — one-way, same-day return, or by the hour. Regular staff movements can run on a single account with one point of contact, so you are not booking trip by trip.",
    waPrefill: `Salam! Corporate transfer enquiry — Riyadh / Dammam (Eastern Province).\n• Company: \n• Trip(s) & dates: \n• Passengers per trip: \n• Vehicle (Executive sedan / SUV / Van): \n• Email (for written quote): \n• Invoicing needed (VAT / PO)? : `,
    emailSubject: "Corporate transfer RFQ — Riyadh–Dammam",
    emailBody: `Hello Taxi Saudi Arabia team,\n\nWe'd like a written quote for corporate transfers on the Riyadh–Dammam / Eastern Province corridor.\n\n• Company name: \n• Contact name & role: \n• Trip(s) & dates: \n• Passengers per trip: \n• Vehicle preference (Executive sedan / SUV / Van): \n• VAT number: \n• PO reference: \n\nPlease confirm invoicing details and a fixed fare before booking.\n\nThank you.`,
  },
  "buraydah-to-riyadh": {
    heading: "Staff travelling between Qassim and Riyadh?",
    intro:
      "Companies with people in Buraydah or Unaizah and meetings in Riyadh can get a written quote by email: executive sedans and full-size SUVs through our partner network, one-way or same-day return, with a fixed fare before booking. Corporate invoicing can be arranged through our sister company.",
    waPrefill: `Salam! Corporate transfer enquiry — Qassim to Riyadh.\n• Company: \n• Pickup (Buraydah / Unaizah / Qassim airport): \n• Riyadh drop-off (office / hotel / RUH flight): \n• Trip(s) & dates: \n• One way or same-day return: \n• Passengers: \n• Email (for written quote): \n• Invoicing needed (VAT / PO)? : `,
    emailSubject: "Corporate transfer RFQ — Qassim to Riyadh",
    emailBody: `Hello Taxi Saudi Arabia team,\n\nWe'd like a written quote for corporate transfers between Qassim and Riyadh.\n\n• Company name: \n• Contact name & role: \n• Pickup (Buraydah / Unaizah / Qassim airport): \n• Riyadh drop-off: \n• Trip(s) & dates: \n• One way or same-day return: \n• Passengers per trip: \n• Vehicle preference (Executive sedan / SUV / Van): \n• VAT number: \n• PO reference: \n\nPlease confirm invoicing details and a fixed fare before booking.\n\nThank you.`,
  },
  "jubail-to-riyadh": {
    heading: "Moving engineers or a project team between Jubail and Riyadh?",
    intro:
      "Contractors and visiting teams can get a written quote by email: executive sedans, full-size SUVs and vans through our partner network, one point of contact, and a fixed fare before booking. Give the company and site name so the pickup point is agreed in advance; site access is arranged by your host. Corporate invoicing can be arranged through our sister company.",
    waPrefill: `Salam! Corporate transfer enquiry — Jubail to Riyadh.\n• Company: \n• Pickup (camp / hotel / site gate): \n• Riyadh drop-off (office / hotel / RUH flight): \n• Trip(s) & dates: \n• Passengers & equipment: \n• Vehicle (Executive sedan / SUV / Van): \n• Email (for written quote): \n• Invoicing needed (VAT / PO)? : `,
    emailSubject: "Corporate transfer RFQ — Jubail to Riyadh",
    emailBody: `Hello Taxi Saudi Arabia team,\n\nWe'd like a written quote for corporate transfers between Jubail and Riyadh.\n\n• Company name: \n• Contact name & role: \n• Pickup in Jubail (camp / hotel / site): \n• Riyadh drop-off: \n• Trip(s) & dates: \n• Passengers per trip: \n• Vehicle preference (Executive sedan / SUV / Van): \n• VAT number: \n• PO reference: \n\nPlease confirm invoicing details and a fixed fare before booking.\n\nThank you.`,
  },
  // Added 2026-12-19 (Dammam plan).
  "dammam-to-jubail": {
    heading: "Moving staff or visitors between Dammam and Jubail?",
    intro:
      "Companies with people in Jubail Industrial City and offices or hotels in Dammam, Al Khobar or Dhahran can get a written quote by email: executive sedans, full-size SUVs and vans through our partner network, one-way, same-day return or regular runs, with a fixed fare before booking. Give the company and site name so the pickup point is agreed in advance; site access is arranged by your host. Corporate invoicing can be arranged through our sister company.",
    waPrefill: `Salam! Corporate transfer enquiry — Dammam / Khobar / Dhahran to Jubail.\n• Company: \n• Pickup (Dammam / Khobar / Dhahran / DMM): \n• Jubail drop-off (camp / hotel / site gate): \n• Trip(s) & dates: \n• One way, return or regular runs: \n• Passengers: \n• Email (for written quote): \n• Invoicing needed (VAT / PO)? : `,
    emailSubject: "Corporate transfer RFQ — Dammam to Jubail",
    emailBody: `Hello Taxi Saudi Arabia team,\n\nWe'd like a written quote for corporate transfers between Dammam and Jubail.\n\n• Company name: \n• Contact name & role: \n• Pickup: \n• Jubail drop-off (camp / hotel / site): \n• Trip(s) & dates: \n• Passengers per trip: \n• Vehicle preference (Executive sedan / SUV / Van): \n• VAT number: \n• PO reference: \n\nPlease confirm invoicing details and a fixed fare before booking.\n\nThank you.`,
  },
  "dammam-to-riyadh": {
    heading: "Sending staff from the Eastern Province to Riyadh?",
    intro:
      "For teams based in Dammam, Dhahran, Al Khobar or Jubail with meetings in the capital, we arrange executive sedans and full-size SUVs with professional drivers through our partner network — one-way, same-day return, or kept with you in Riyadh by the hour. Corporate invoicing can be arranged through our sister company.",
    waPrefill: `Salam! Corporate transfer enquiry — Dammam / Eastern Province to Riyadh.\n• Company: \n• Pickup city (Dammam / Khobar / Dhahran / Jubail): \n• Trip(s) & dates: \n• Passengers per trip: \n• Vehicle (Executive sedan / SUV / Van): \n• Email (for written quote): \n• Invoicing needed (VAT / PO)? : `,
    emailSubject: "Corporate transfer RFQ — Dammam to Riyadh",
    emailBody: `Hello Taxi Saudi Arabia team,\n\nWe'd like a written quote for corporate transfers from the Eastern Province to Riyadh.\n\n• Company name: \n• Contact name & role: \n• Pickup city (Dammam / Khobar / Dhahran / Jubail): \n• Trip(s) & dates: \n• Passengers per trip: \n• Vehicle preference (Executive sedan / SUV / Van): \n• VAT number: \n• PO reference: \n\nPlease confirm invoicing details and a fixed fare before booking.\n\nThank you.`,
  },
  "jeddah-to-kaec": {
    heading: "Business travel to King Abdullah Economic City?",
    intro:
      "For KAEC — King Abdullah Port, the Industrial Valley and business visits — we run executive sedans and full-size SUVs with professional chauffeurs, one-way or by the hour with waiting time. Regular company travel can run on a single account with one point of contact instead of trip-by-trip bookings.",
    waPrefill: `Salam! Corporate transfer enquiry — Jeddah / KAEC (King Abdullah Economic City).\n• Company: \n• Trip(s) & dates: \n• Passengers per trip: \n• Vehicle (Executive sedan / SUV / Van): \n• Email (for written quote): \n• Invoicing needed (VAT / PO)? : `,
    emailSubject: "Corporate transfer RFQ — Jeddah–KAEC",
    emailBody: `Hello Taxi Saudi Arabia team,\n\nWe'd like a written quote for corporate transfers between Jeddah and King Abdullah Economic City (KAEC).\n\n• Company name: \n• Contact name & role: \n• Trip(s) & dates: \n• Passengers per trip: \n• Vehicle preference (Executive sedan / SUV / Van): \n• VAT number: \n• PO reference: \n\nPlease confirm invoicing details and a fixed fare before booking.\n\nThank you.`,
  },
  "riyadh-to-jeddah": {
    heading: "Business travel between Riyadh and Jeddah?",
    intro:
      "For executives and delegations moving between the capital and the Red Sea coast we run executive sedans and full-size SUVs with professional chauffeurs — work or rest across the 950 km drive, or ask about a fly + private-transfer alternative for time-sensitive trips. Regular company travel can run on one account with a single point of contact.",
    waPrefill: `Salam! Executive car with driver — Riyadh / Jeddah.\n• Company: \n• Trip(s) & dates: \n• Passengers per trip: \n• Vehicle (Executive sedan / SUV / Van): \n• Email (for written quote): \n• Invoicing needed (VAT / PO)? : `,
    emailSubject: "Corporate transfer RFQ — Riyadh–Jeddah",
    emailBody: `Hello Taxi Saudi Arabia team,\n\nWe'd like a written quote for corporate transfers between Riyadh and Jeddah.\n\n• Company name: \n• Contact name & role: \n• Trip(s) & dates: \n• Passengers per trip: \n• Vehicle preference (Executive sedan / SUV / Van): \n• VAT number: \n• PO reference: \n\nPlease confirm invoicing details and a fixed fare before booking.\n\nThank you.`,
  },
  "red-sea-airport-to-amaala": {
    heading: "VIP or delegation arrival for AMAALA?",
    intro:
      "For executive arrivals, event organisers and travel coordinators booking AMAALA we arrange executive sedans and full-size SUVs through our partner network, with meet & greet at Red Sea International Airport and flight tracking. Multi-vehicle delegation movements can run on one account with a single point of contact.",
    waPrefill: `Salam! VIP / delegation transfer — Red Sea Airport to AMAALA.\n• Company / event: \n• Flight no. & arrival date: \n• Passengers: \n• Vehicle (Executive sedan / SUV / Van): \n• Email (for written quote): \n• Invoicing needed (VAT / PO)? : `,
    emailSubject: "Corporate/VIP transfer RFQ — Red Sea Airport–AMAALA",
    emailBody: `Hello Taxi Saudi Arabia team,\n\nWe'd like a written quote for VIP or delegation transfers from Red Sea International Airport to AMAALA.\n\n• Company / organisation: \n• Contact name & role: \n• Flight no. & arrival date/time: \n• Passengers: \n• Vehicle preference (Executive sedan / SUV / Van): \n• VAT number: \n• PO reference: \n\nPlease confirm invoicing details and a fixed fare before booking.\n\nThank you.`,
  },
  "red-sea-airport-to-neom": {
    heading: "Business travel to NEOM?",
    intro:
      "For business visitors and contractors arriving for NEOM project work we arrange executive sedans and full-size SUVs through our partner network, with meet & greet at Red Sea International Airport and flight tracking on to NEOM and NEOM Bay. Some NEOM gates require access clearance — confirm your permit in advance. Regular staff travel can run on one account with a single point of contact.",
    waPrefill: `Salam! Corporate transfer — Red Sea Airport to NEOM.\n• Company: \n• Flight no. & arrival date: \n• Passengers: \n• Vehicle (Executive sedan / SUV / Van): \n• NEOM site / gate clearance confirmed?: \n• Email (for written quote): \n• Invoicing needed (VAT / PO)? : `,
    emailSubject: "Corporate transfer RFQ — Red Sea Airport–NEOM",
    emailBody: `Hello Taxi Saudi Arabia team,\n\nWe'd like a written quote for corporate transfers from Red Sea International Airport to NEOM.\n\n• Company name: \n• Contact name & role: \n• Flight no. & arrival date/time: \n• Passengers: \n• Vehicle preference (Executive sedan / SUV / Van): \n• NEOM site / gate clearance: \n• VAT number: \n• PO reference: \n\nPlease confirm invoicing details and a fixed fare before booking.\n\nThank you.`,
  },
};

// Umrah group & family (Path B) block config for pilgrim routes. Shared JSX;
// only heading/intro/prefills differ per corridor.
const UMRAH_GROUP_CONFIG: Record<string, { heading: string; intro: string; waPrefill: string; emailSubject: string; emailBody: string }> = {
  "dammam-to-makkah": {
    heading: "Going for Umrah from the Eastern Province with family or a group?",
    intro:
      "For families and Umrah groups we arrange a full-size SUV or van so everyone travels together with their luggage — one vehicle and one chauffeur from Dammam, Al Khobar or Dhahran to your Makkah hotel, with prayer and rest stops on the way. Pilgrims coming from the Riyadh direction enter Ihram at Qarn Al-Manazil (As-Sayl); tell us when you book and we plan that stop into the trip.",
    waPrefill: `Salam! Umrah transfer — Dammam / Eastern Province to Makkah.\n• Pickup (Dammam / Khobar / Dhahran): \n• Date & time: \n• Passengers (adults / children): \n• Luggage: \n• Vehicle (Sedan / SUV / Van): \n• Makkah hotel: \n• Ihram stop at the Miqat needed? : `,
    emailSubject: "Umrah group transfer RFQ — Dammam to Makkah",
    emailBody: `Hello Taxi Saudi Arabia team,\n\nWe'd like a written quote for an Umrah group transfer from the Eastern Province to Makkah.\n\n• Agency / group name: \n• Contact name: \n• Pickup city (Dammam / Khobar / Dhahran): \n• Travel date: \n• Number of pilgrims (adults / children): \n• Luggage: \n• Vehicle(s) needed (SUV / Van): \n• Makkah hotel: \n\nPlease confirm a fixed fare in writing before booking.\n\nThank you.`,
  },
  "jeddah-airport-to-swissotel-makkah": {
    heading: "Travelling as a family or Umrah group?",
    intro:
      "For families and groups we arrange a full-size SUV or van so everyone travels together with their luggage — one vehicle and one chauffeur from Jeddah Airport straight to Swissotel Al Maqam Makkah. Meet & greet at arrivals, prayer and rest stops on request, and help with bags at the hotel.",
    waPrefill: `Salam! Umrah transfer — Jeddah Airport to Swissotel Makkah.\n• Flight no. & arrival time: \n• Passengers (adults / children): \n• Luggage: \n• Vehicle (Sedan / SUV / Van): \n• Prayer / rest stops needed? : `,
    emailSubject: "Umrah group transfer RFQ — Jeddah Airport to Makkah",
    emailBody: `Hello Taxi Saudi Arabia team,\n\nWe'd like a written quote for Umrah airport transfers from Jeddah Airport (JED) to Makkah.\n\n• Agency / group name: \n• Contact name: \n• Arrival date & flight number: \n• Number of pilgrims (adults / children): \n• Luggage: \n• Vehicle(s) needed (SUV / Van): \n• Hotel in Makkah: \n• Prayer / rest stops needed?: \n\nPlease confirm a fixed fare before booking.\n\nThank you.`,
  },
  "jeddah-to-madinah": {
    heading: "Travelling to Madinah as a family or group?",
    intro:
      "For families and Umrah groups we arrange a full-size SUV or van so everyone travels together with their luggage — one vehicle and one chauffeur from Jeddah to your Madinah hotel near Masjid an-Nabawi, with prayer and rest stops along the Haramain highway.",
    waPrefill: `Salam! Umrah transfer — Jeddah to Madinah.\n• Date & time: \n• Passengers (adults / children): \n• Luggage: \n• Vehicle (Sedan / SUV / Van): \n• Madinah hotel: `,
    emailSubject: "Umrah group transfer RFQ — Jeddah to Madinah",
    emailBody: `Hello Taxi Saudi Arabia team,\n\nWe'd like a written quote for Umrah transfers from Jeddah to Madinah.\n\n• Agency / group name: \n• Contact name: \n• Travel date: \n• Number of pilgrims (adults / children): \n• Luggage: \n• Vehicle(s) needed (SUV / Van): \n• Madinah hotel: \n\nPlease confirm a fixed fare before booking.\n\nThank you.`,
  },
  "jeddah-airport-to-madinah": {
    heading: "Arriving for Umrah or Ziyarat — family or group?",
    intro:
      "For families and groups we arrange a full-size SUV or van so everyone travels together with their luggage — one vehicle and one chauffeur from King Abdulaziz International Airport (JED) to your Madinah hotel, with prayer and rest stops on request.",
    waPrefill: `Salam! Umrah transfer — Jeddah Airport (JED) to Madinah.
• Date & time: 
• Flight no. (if arriving): 
• Passengers (adults / children): 
• Luggage: 
• Vehicle (Sedan / SUV / Van): `,
    emailSubject: "Umrah group transfer RFQ — Jeddah Airport (JED) to Madinah",
    emailBody: `Hello Taxi Saudi Arabia team,

We'd like a written quote for an Umrah group transfer: Jeddah Airport (JED) to Madinah.

• Agency / group name: 
• Contact name: 
• Travel date: 
• Number of passengers: 
• Luggage: 
• Vehicle preference (SUV / Van / Coaster): 

Please confirm a fixed fare before booking.

Thank you.`,
  },
  "jeddah-to-makkah": {
    heading: "Travelling to Makkah for Umrah — family or group?",
    intro:
      "For families and Umrah groups we arrange a full-size SUV or van so everyone travels together with their luggage — one vehicle and one chauffeur from Jeddah to your Makkah hotel, with prayer and rest stops on request.",
    waPrefill: `Salam! Umrah transfer — Jeddah to Makkah.
• Date & time: 
• Flight no. (if arriving): 
• Passengers (adults / children): 
• Luggage: 
• Vehicle (Sedan / SUV / Van): `,
    emailSubject: "Umrah group transfer RFQ — Jeddah to Makkah",
    emailBody: `Hello Taxi Saudi Arabia team,

We'd like a written quote for an Umrah group transfer: Jeddah to Makkah.

• Agency / group name: 
• Contact name: 
• Travel date: 
• Number of passengers: 
• Luggage: 
• Vehicle preference (SUV / Van / Coaster): 

Please confirm a fixed fare before booking.

Thank you.`,
  },
  "makkah-to-madinah": {
    heading: "Umrah group between the Holy Cities?",
    intro:
      "For families and Umrah groups we arrange a full-size SUV or van so everyone travels together with their luggage — one vehicle and one chauffeur from Makkah to your Madinah hotel, with prayer and rest stops along the way.",
    waPrefill: `Salam! Umrah transfer — Makkah to Madinah.\n• Date & time: \n• Passengers (adults / children): \n• Luggage: \n• Vehicle (Sedan / SUV / Van): \n• Madinah hotel: `,
    emailSubject: "Umrah group transfer RFQ — Makkah to Madinah",
    emailBody: `Hello Taxi Saudi Arabia team,\n\nWe'd like a written quote for Umrah transfers between Makkah and Madinah.\n\n• Agency / group name: \n• Contact name: \n• Travel date: \n• Number of pilgrims (adults / children): \n• Luggage: \n• Vehicle(s) needed (SUV / Van): \n• Madinah hotel: \n\nPlease confirm a fixed fare before booking.\n\nThank you.`,
  },
  "riyadh-to-makkah": {
    heading: "Umrah group from Riyadh to Makkah?",
    intro:
      "For families and Umrah groups we arrange a full-size SUV or van so everyone travels together with their luggage on the long drive from Riyadh — one vehicle and one chauffeur, with a Miqat stop at Qarn Al-Manazil for those coming from Najd, and prayer and rest stops along the way.",
    waPrefill: `Salam! Umrah transfer — Riyadh to Makkah.\n• Date & time: \n• Passengers (adults / children): \n• Luggage: \n• Vehicle (Sedan / SUV / Van): \n• Miqat stop for Ihram? : `,
    emailSubject: "Umrah group transfer RFQ — Riyadh to Makkah",
    emailBody: `Hello Taxi Saudi Arabia team,\n\nWe'd like a written quote for Umrah transfers from Riyadh to Makkah.\n\n• Agency / group name: \n• Contact name: \n• Travel date: \n• Number of pilgrims (adults / children): \n• Luggage: \n• Vehicle(s) needed (SUV / Van): \n• Miqat stop for Ihram?: \n\nPlease confirm a fixed fare before booking.\n\nThank you.`,
  },
  "jeddah-airport-to-makkah": {
    heading: "Arriving for Umrah — family or group?",
    intro:
      "For families and groups we arrange a full-size SUV or van so everyone travels together with their luggage — one vehicle and one chauffeur from Jeddah Airport (JED) to Makkah. Meet & greet in the arrivals hall, flight tracking, and prayer or rest stops on request.",
    waPrefill: `Salam! Umrah transfer — Jeddah Airport to Makkah.\n• Flight no. & arrival time: \n• Passengers (adults / children): \n• Luggage: \n• Vehicle (Sedan / SUV / Van): \n• Prayer / rest stops needed? : `,
    emailSubject: "Umrah group transfer RFQ — Jeddah Airport to Makkah",
    emailBody: `Hello Taxi Saudi Arabia team,\n\nWe'd like a written quote for Umrah airport transfers from Jeddah Airport (JED) to Makkah.\n\n• Agency / group name: \n• Contact name: \n• Arrival date & flight number: \n• Number of pilgrims (adults / children): \n• Luggage: \n• Vehicle(s) needed (SUV / Van): \n• Prayer / rest stops needed?: \n\nPlease confirm a fixed fare before booking.\n\nThank you.`,
  },
};

// Bespoke sections for Kuwait cross-border corridors, rendered by the shared
// KuwaitRouteSections component. Add a slug here to give a Kuwait → Saudi route
// the full journey / coverage / border / why-book / CTA treatment. Facts only.
const KUWAIT_ROUTE_SECTIONS: Record<string, KuwaitRouteConfig> = {
};

// Route-specific, entity-rich content for the highest-value Jeddah corridors.
// Keyed by slug → above-the-fold answer + featured-snippet facts + bespoke FAQs.
const ROUTE_CONTENT: Record<string, { tldr: string; tldrFacts: { label: string; value: string }[]; faqs: { question: string; answer: string }[] }> = {
  "alula-to-madinah": {
    tldr: "AlUla to Madinah is about 330 km — roughly 3 hours of driving. A private car collects you from your AlUla hotel and drops you at your Madinah hotel or Madinah Airport (MED) at a fixed fare confirmed on WhatsApp before booking. It is the natural next leg after a heritage stay, and for many travellers the start of Ziyarat. We track your flight if you are connecting at MED.",
    tldrFacts: [
      { label: "Distance", value: "~330 km" },
      { label: "Drive time", value: "~3 hr" },
      { label: "Ends at", value: "Madinah hotel or MED" },
      { label: "Fare", value: "Agreed before booking" },
    ],
    faqs: [
      { question: "How far is AlUla from Madinah by road?", answer: "About 330 km, roughly 3 hours of driving, plus any prayer or rest stops you ask for." },
      { question: "Can you take me from my AlUla hotel straight to my Madinah hotel?", answer: "Yes. The car collects you at the hotel and drops you as close to your Madinah hotel as vehicles are permitted, with all luggage in one vehicle." },
      { question: "Can I go to Madinah Airport (MED) instead?", answer: "Yes. Send your flight time and we work the pickup back from it, leaving a margin for the drive. We track the flight if you are arriving rather than departing." },
      { question: "Is it better to book this together with Madinah to AlUla?", answer: "Many visitors book both legs so the same arrangement runs the whole trip. Tell us the dates for each leg and we quote them together." },
      { question: "Can we stop on the way?", answer: "Yes — prayer, meal and photo stops. Tell us when you book so the quote reflects them." },
      { question: "Can I travel with a lot of luggage?", answer: "Yes. Give us the number of large cases and passengers; a full-size SUV or van is the usual choice." },
    ],
  },
  "alula-to-riyadh": {
    tldr: "AlUla to Riyadh is about 1,050 km by road — roughly 10 hours of driving, so it is a full day. A private car goes door to door at a fixed fare confirmed on WhatsApp before booking, with rest and prayer stops. Many travellers fly from AlUla International Airport (ULH) instead and use a car at each end; the road suits families, groups, heavy luggage and travellers who want to stop on the way.",
    tldrFacts: [
      { label: "Distance", value: "~1,050 km" },
      { label: "Drive time", value: "~10 hr" },
      { label: "Format", value: "Full day, door to door" },
      { label: "Fare", value: "Agreed before booking" },
    ],
    faqs: [
      { question: "How long is the drive from AlUla to Riyadh?", answer: "About 1,050 km and roughly 10 hours of driving, plus rest and prayer stops. Plan for a full day and an early start." },
      { question: "Should I drive or fly from AlUla to Riyadh?", answer: "For one or two light travellers, flying from ULH is faster, with a car at each end. Driving makes sense for families, groups, heavy luggage, or when you want to stop on the way. Check which airlines currently serve ULH before deciding." },
      { question: "Can we break the journey overnight?", answer: "Yes. Ask for a two-day quote with an overnight stop and we include it." },
      { question: "Which vehicle is best for 10 hours on the road?", answer: "A full-size SUV is the usual choice for comfort; vans suit larger groups. Tell us passengers and luggage and the vehicle is confirmed with the fare." },
      { question: "Can the driver collect us from an AlUla resort?", answer: "Yes — hotel or resort entrance, or AlUla Airport. Give us the property name when you request the quote." },
      { question: "Can a company be invoiced?", answer: "Yes. Corporate invoicing can be arranged through our sister company. Email your trip details for a written quote." },
    ],
  },
  "alula-to-jeddah": {
    tldr: "AlUla to Jeddah is about 700 km — roughly 6 hours 40 minutes of driving. A private car takes you from your AlUla hotel to your Jeddah hotel or King Abdulaziz International Airport (JED) at a fixed fare confirmed on WhatsApp before booking. It suits families and groups continuing to the Red Sea coast or on to Makkah, and travellers who prefer one vehicle to a flight connection.",
    tldrFacts: [
      { label: "Distance", value: "~700 km" },
      { label: "Drive time", value: "~6 hr 40 min" },
      { label: "Ends at", value: "Jeddah hotel or JED" },
      { label: "Fare", value: "Agreed before booking" },
    ],
    faqs: [
      { question: "How far is AlUla from Jeddah?", answer: "About 700 km by road, roughly 6 hours 40 minutes of driving plus stops." },
      { question: "Can you drop us at Jeddah airport for a flight?", answer: "Yes. Send your JED flight time and we set the pickup from AlUla so you arrive with a comfortable margin." },
      { question: "Can we continue to Makkah after Jeddah?", answer: "Yes. Ask for the extra leg when you request the quote and we price the journey as one booking or two." },
      { question: "Is the drive comfortable with children?", answer: "Yes, with planned rest stops. Tell us the children's ages and we choose a vehicle with room for seats and bags." },
      { question: "Do you also run Jeddah to AlUla?", answer: "Yes. The same arrangement runs in the opposite direction; see the Jeddah to AlUla route." },
      { question: "How is the fare set?", answer: "One fixed fare for the whole car, agreed on WhatsApp before booking — no meter, no surge." },
    ],
  },
  "amaala-to-alula": {
    tldr: "AMAALA and AlUla are separate destinations: AMAALA is on the Red Sea coast, AlUla is inland. A private transfer between them is a long planned leg of about 295 km as a planning estimate — roughly 35 km from the Red Sea International Airport gateway plus about 260 km on to AlUla. We collect you from your AMAALA resort (or RSI) and take you to your AlUla hotel, with the fare agreed before booking.",
    tldrFacts: [
      { label: "Distance", value: "~295 km (planning estimate)" },
      { label: "Starts", value: "AMAALA resort or RSI" },
      { label: "Ends", value: "Your AlUla hotel" },
      { label: "Fare", value: "Agreed before booking" },
    ],
    faqs: [
      { question: "Is AMAALA near AlUla?", answer: "No. AMAALA is on the Red Sea coast and AlUla is inland in north-west Saudi Arabia. They are separate destinations, linked by a long road transfer." },
      { question: "How far is AMAALA from AlUla by road?", answer: "About 295 km as a planning estimate: roughly 35 km from the Red Sea International Airport gateway, then about 260 km to AlUla. The driver confirms timing for your day." },
      { question: "Can you collect us from Four Seasons Resort and Residences AMAALA?", answer: "Yes — give us the resort name when you request the quote. We are independent of the resort and have no partnership with it." },
      { question: "Should we fly into RSI or AlUla first?", answer: "Either order works. Many guests land at Red Sea International Airport for AMAALA and transfer to AlUla by road afterwards; the same transfer runs in reverse." },
      { question: "Can you handle a group or delegation?", answer: "Yes. Vehicles from executive sedans to coasters are available through our partner network; email for a written quote." },
      { question: "Do you track my flight?", answer: "Yes. Share your RSI flight number and a delay moves your pickup." },
    ],
  },
  "alula-to-amaala": {
    tldr: "AlUla to AMAALA is a planned inter-destination transfer from the inland heritage oasis to the Red Sea coast — about 295 km as a planning estimate. A private car collects you from your AlUla hotel and takes you to your AMAALA resort or to Red Sea International Airport (RSI) for your flight, with the fare agreed on WhatsApp before booking. AlUla and AMAALA are separate destinations.",
    tldrFacts: [
      { label: "Distance", value: "~295 km (planning estimate)" },
      { label: "Starts", value: "Your AlUla hotel" },
      { label: "Ends", value: "AMAALA resort or RSI" },
      { label: "Fare", value: "Agreed before booking" },
    ],
    faqs: [
      { question: "How long does AlUla to AMAALA take?", answer: "Roughly 5 hours as a planning estimate, depending on the exact resort and stops. The driver confirms the timing for your day." },
      { question: "Can you drop us at the airport rather than the resort?", answer: "Yes. For an RSI flight we work the pickup back from your departure time and add a safety margin." },
      { question: "Is it worth driving rather than flying?", answer: "Driving is door to door with all luggage and a time you choose. Flying can be quicker for light travellers when a suitable flight exists; check current schedules and remember a car is still needed at each end." },
      { question: "Can we stop on the way?", answer: "Yes — rest, prayer or photo stops. Tell us when you book." },
      { question: "Can we add Shura Island afterwards?", answer: "Yes. Shura Island is another Red Sea destination near RSI; we can quote the onward leg." },
      { question: "How do I pay?", answer: "Cash to the driver or bank transfer, with an electronic receipt on request." },
    ],
  },
  "neom-to-alula": {
    tldr: "NEOM to AlUla is about 400 km by road — roughly 6 hours 45 minutes of driving from the NEOM Bay Airport area. A private car collects you at NEOM (NEOM Bay Airport, Sharma, Magna or Oxagon) and takes you to your AlUla hotel at a fixed fare confirmed on WhatsApp before booking. It suits NEOM visitors adding AlUla's heritage, and AlUla guests heading to NEOM for business. Some NEOM sites need access clearance, which you arrange in advance.",
    tldrFacts: [
      { label: "Distance", value: "~400 km" },
      { label: "Drive time", value: "~6 hr 45 min" },
      { label: "Starts", value: "NEOM Bay Airport area" },
      { label: "Fare", value: "Agreed before booking" },
    ],
    faqs: [
      { question: "How far is NEOM from AlUla?", answer: "About 400 km by road, roughly 6 hours 45 minutes from the NEOM Bay Airport area; other NEOM sites differ, so tell us your exact pickup." },
      { question: "Which NEOM pickup points do you cover?", answer: "NEOM Bay Airport, Sharma, Magna and Oxagon. Give us the exact location when you request the quote." },
      { question: "Do I need clearance to be collected inside NEOM?", answer: "Some NEOM gates and sites require access clearance. Confirm yours before the day; we cannot arrange it for you." },
      { question: "Is it better to drive or to fly via Tabuk?", answer: "Driving is door to door in one vehicle. Flights can shorten the day for light travellers if schedules suit; a car is still needed at each end." },
      { question: "Can we stop in Tabuk on the way?", answer: "Yes. Tell us and we include the stop in the quote." },
      { question: "Can a business team be invoiced?", answer: "Yes. Corporate invoicing can be arranged through our sister company. Email your trip details for a written quote." },
    ],
  },
  "alula-to-neom": {
    tldr: "AlUla to NEOM is about 400 km by road — roughly 6 hours 45 minutes of driving to the NEOM Bay Airport area. A private car collects you from your AlUla hotel and drops you at NEOM (NEOM Bay Airport, Sharma, Magna or Oxagon) at a fixed fare confirmed on WhatsApp before booking. Some NEOM sites need access clearance, arranged in advance; we provide the transport only.",
    tldrFacts: [
      { label: "Distance", value: "~400 km" },
      { label: "Drive time", value: "~6 hr 45 min" },
      { label: "Ends at", value: "NEOM Bay Airport area" },
      { label: "Fare", value: "Agreed before booking" },
    ],
    faqs: [
      { question: "How long is the drive from AlUla to NEOM?", answer: "About 400 km, roughly 6 hours 45 minutes to the NEOM Bay Airport area, plus stops." },
      { question: "Can you drop me at NEOM Bay Airport for a flight?", answer: "Yes. Send your flight time and we set the pickup from AlUla with a comfortable margin." },
      { question: "Do I need a permit to enter NEOM sites?", answer: "Some NEOM gates require access clearance. Confirm yours in advance; it is not something we arrange." },
      { question: "Can we break the journey?", answer: "Yes. Ask for a stop on the way or an overnight and we quote it." },
      { question: "Which vehicle should we pick for 400 km?", answer: "A full-size SUV for comfort, or a van for groups. Tell us passengers and luggage and we confirm the vehicle with the fare." },
      { question: "Can I book the return NEOM to AlUla too?", answer: "Yes, and quoting both legs together is common." },
    ],
  },
  "red-sea-airport-to-alula": {
    tldr: "Red Sea International Airport (RSI) and AlUla are separate destinations about 260 km apart by road — roughly 4 hours 25 minutes of driving. A private car takes you from RSI, or from a Red Sea resort, to your AlUla hotel at a fixed fare confirmed on WhatsApp before booking. We track your flight, and 15–30 minutes of waiting after landing is free. Distances are road-routing estimates; the driver confirms the timing for your day.",
    tldrFacts: [
      { label: "Distance", value: "~260 km" },
      { label: "Drive time", value: "~4 hr 25 min" },
      { label: "Flights", value: "We track your flight" },
      { label: "Fare", value: "Agreed before booking" },
    ],
    faqs: [
      { question: "How far is Red Sea International Airport from AlUla?", answer: "About 260 km by road, roughly 4 hours 25 minutes. It is a road-routing estimate; the driver confirms timing for your day and you can ask for rest and prayer stops." },
      { question: "Is AlUla near the Red Sea resorts?", answer: "No. AlUla is inland in north-west Saudi Arabia; Shura Island, AMAALA and Red Sea International Airport are on the Red Sea coast. They are separate destinations that travellers combine, which is why a private inter-destination transfer is useful." },
      { question: "Can I book a transfer from Shura Island or AMAALA to AlUla?", answer: "Yes. Most Red Sea resort guests fly in via RSI; we collect you from RSI or from your resort and drive to your AlUla hotel. Tell us the resort name when you request the quote." },
      { question: "Is it better to drive or fly between the Red Sea and AlUla?", answer: "Driving is door to door in one vehicle with all luggage and a departure time you choose. Flying can be faster for light, solo travellers when a suitable flight exists; check which airlines currently connect the two airports, and remember you still need a car at each end." },
      { question: "Do you track my flight into RSI?", answer: "Yes. Share your flight number when you book and we track the flight, so a delay moves your pickup. 15–30 minutes of waiting after landing is free." },
      { question: "Can we stop on the way?", answer: "Yes. Tell us your rest, prayer or photo stops when you book so the quote reflects them." },
      { question: "Can companies be invoiced?", answer: "Yes. Corporate invoicing can be arranged through our sister company. Email your trip details for a written quote." },
    ],
  },
  "alula-to-red-sea-airport": {
    tldr: "AlUla to Red Sea International Airport (RSI) is about 260 km by road — roughly 4 hours 25 minutes. A private car collects you from your AlUla hotel and takes you to RSI or on to a Red Sea resort at a fixed fare confirmed on WhatsApp before booking. We work the pickup back from your flight time, and we track your flight. AlUla and the Red Sea coast are separate destinations; distances are road-routing estimates.",
    tldrFacts: [
      { label: "Distance", value: "~260 km" },
      { label: "Drive time", value: "~4 hr 25 min" },
      { label: "Pickup", value: "Worked back from your flight" },
      { label: "Fare", value: "Agreed before booking" },
    ],
    faqs: [
      { question: "How long does it take to drive from AlUla to Red Sea International Airport?", answer: "About 4 hours 25 minutes for roughly 260 km, as a road-routing estimate. We set your pickup time from your flight and add a safety margin." },
      { question: "Can you take us to Shura Island or AMAALA instead of the airport?", answer: "Yes. Say which resort you are staying at and we quote the drop-off there. Shura Island and AMAALA are separate Red Sea destinations, and the final leg from RSI is short." },
      { question: "What time should the car leave AlUla for an afternoon flight?", answer: "We work it back from your departure time and the drive. Send the flight time and your AlUla hotel and we suggest the pickup." },
      { question: "Can we add a stop on the way?", answer: "Yes — rest and prayer stops, or a photo stop. Tell us when you book so the quote reflects it." },
      { question: "How is the fare agreed?", answer: "One fixed fare for the whole car, confirmed on WhatsApp before booking — no meter and no surge." },
      { question: "Can I cancel?", answer: "Cancellation is free up to 24 hours before pickup." },
    ],
  },
  "jeddah-airport-to-makkah": {
    tldr: "A private transfer from Jeddah Airport (JED) to Makkah (Mecca) is about 80 km and takes roughly 1 hour. Fares are confirmed on WhatsApp before booking, available 24/7, with prayer and rest stops on request.",
    tldrFacts: [
      { label: "Distance", value: "~80 km" },
      { label: "Time", value: "~1 hour" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Jeddah airport from Makkah?", answer: "King Abdulaziz International Airport (JED) is about 80 km from Makkah — roughly a 1-hour drive on the Makkah Expressway, traffic permitting." },
      { question: "How much is a taxi from Jeddah airport to Makkah?", answer: "Fares are confirmed on WhatsApp for a sedan, with SUVs and vans available for families and extra luggage. Message us on WhatsApp with your flight time and passenger count for a clear quote before booking — no surge, tolls included." },
      { question: "Does a Jeddah pickup involve a Miqat stop?", answer: "A pickup in Jeddah does not by itself involve a Miqat stop. Whether a Miqat matters for you depends on where you travelled from and on your own religious circumstances, which we cannot advise on. If your plans include a stop, tell us when you book and we will plan it." },
      { question: "Is the Jeddah airport to Makkah taxi available at night?", answer: "Yes, we are available 24/7. We track your flight number, so the driver is waiting at arrivals even for late-night or delayed flights." },
      { question: "Which is better — taxi or the Haramain train?", answer: "A private transfer is door-to-door from the airport to your Makkah hotel with luggage help and no station transfers. The Haramain high-speed train is fast but requires transfers to and from the stations. For pilgrims with luggage, the direct taxi is usually more convenient." },
      { question: "Where do I meet my driver at Jeddah airport?", answer: "Your driver provides meet & greet at arrivals. Terminal assignments at Jeddah airport have changed since Terminal 4 opened in September 2026, so confirm the terminal your airline shows when you book. We track your flight, so pickup timing adjusts if you land early or late." },
      { question: "Is a private transfer cheaper than Uber or Careem from Jeddah to Makkah?", answer: "A private, pre-booked taxi gives you a confirmed vehicle and driver waiting at arrivals with no surge pricing during peak Umrah season — unlike ride-hailing apps, which can be scarce or surge-priced right after international flights land. Message us on WhatsApp to compare your options for a quote." },
      { question: "Do you provide a taxi service from Jeddah to Mecca for groups?", answer: "Yes. Alongside sedans, we arrange SUVs and vans for Umrah groups and families travelling together from Jeddah Airport to Mecca, with one driver and vehicle for the whole party." },
    ],
  },
  "jeddah-airport-to-fairmont-makkah": {
    tldr: "A taxi from Jeddah Airport (JED) to the Fairmont Makkah Clock Royal Tower is about 80 km and takes roughly 1 hour. The fare is fixed, confirmed on WhatsApp available 24/7, with drop-off right at the hotel entrance overlooking Masjid al-Haram.",
    tldrFacts: [
      { label: "Distance", value: "~80 km" },
      { label: "Time", value: "~1 hour" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is the Fairmont Makkah Clock Royal Tower from Jeddah airport?", answer: "About 80 km — roughly a 1-hour drive on the Makkah Expressway. The hotel sits directly in the Abraj Al Bait complex, overlooking Masjid al-Haram." },
      { question: "How much is a taxi from Jeddah airport to the Fairmont Makkah?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, with SUVs and vans available for families and extra luggage. Confirmed before booking, no surge, tolls included." },
      { question: "Does a Jeddah pickup involve a Miqat stop?", answer: "A pickup in Jeddah does not by itself involve a Miqat stop. Whether a Miqat matters for you depends on where you travelled from and on your own religious circumstances, which we cannot advise on. If your plans include a stop, tell us when you book and we will plan it." },
      { question: "Will the driver drop me at the hotel entrance?", answer: "Yes, as close to the Fairmont's entrance as vehicle access allows — during peak prayer times the driver uses the nearest permitted drop-off point, just a short walk from the lobby." },
    ],
  },
  "jeddah-airport-to-swissotel-makkah": {
    tldr: "A taxi from Jeddah Airport (JED) to Swissotel Al Maqam Makkah is about 80 km and takes roughly 1 hour. The fare is fixed, confirmed on WhatsApp available 24/7, with drop-off at the hotel, steps from Masjid al-Haram.",
    tldrFacts: [
      { label: "Distance", value: "~80 km" },
      { label: "Time", value: "~1 hour" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Swissotel Al Maqam Makkah from Jeddah airport?", answer: "About 80 km — roughly a 1-hour drive on the Makkah Expressway. The hotel is in the Abraj Al Bait towers, a short walk from Masjid al-Haram." },
      { question: "How much is a taxi from Jeddah airport to Swissotel Makkah?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, with SUVs and vans available for families and extra luggage. Confirmed before booking, no surge, tolls included." },
      { question: "Does a Jeddah pickup involve a Miqat stop?", answer: "A pickup in Jeddah does not by itself involve a Miqat stop. Whether a Miqat matters for you depends on where you travelled from and on your own religious circumstances, which we cannot advise on. If your plans include a stop, tell us when you book and we will plan it." },
      { question: "Is the transfer available for late-night flight arrivals?", answer: "Yes, we are available 24/7. We track your flight number so the driver is waiting even for delayed or late-night arrivals." },
    ],
  },
  "jeddah-airport-to-pullman-zamzam-makkah": {
    tldr: "A taxi from Jeddah Airport (JED) to Pullman Zamzam Makkah is about 80 km and takes roughly 1 hour. The fare is fixed, confirmed on WhatsApp available 24/7, with drop-off at one of the closest hotels to Masjid al-Haram.",
    tldrFacts: [
      { label: "Distance", value: "~80 km" },
      { label: "Time", value: "~1 hour" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Pullman Zamzam Makkah from Jeddah airport?", answer: "About 80 km — roughly a 1-hour drive on the Makkah Expressway. It's one of the closest hotels to Masjid al-Haram." },
      { question: "How much is a taxi from Jeddah airport to Pullman Zamzam Makkah?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, with SUVs and vans available for families and extra luggage. Confirmed before booking, no surge, tolls included." },
      { question: "Does a Jeddah pickup involve a Miqat stop?", answer: "A pickup in Jeddah does not by itself involve a Miqat stop. Whether a Miqat matters for you depends on where you travelled from and on your own religious circumstances, which we cannot advise on. If your plans include a stop, tell us when you book and we will plan it." },
      { question: "Will the driver help with luggage at the hotel?", answer: "Yes, the driver assists with luggage from the vehicle to the hotel entrance, especially useful for families and larger groups." },
    ],
  },
  "jeddah-airport-to-conrad-makkah": {
    tldr: "A taxi from Jeddah Airport (JED) to Conrad Makkah is about 80 km and takes roughly 1 hour. The fare is fixed, confirmed on WhatsApp available 24/7, with drop-off near King Abdulaziz Gate, a short walk from Masjid al-Haram.",
    tldrFacts: [
      { label: "Distance", value: "~80 km" },
      { label: "Time", value: "~1 hour" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Conrad Makkah from Jeddah airport?", answer: "About 80 km — roughly a 1-hour drive on the Makkah Expressway. The hotel is a short walk from Masjid al-Haram via King Abdulaziz Gate." },
      { question: "How much is a taxi from Jeddah airport to Conrad Makkah?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, with SUVs and vans available for families and extra luggage. Confirmed before booking, no surge, tolls included." },
      { question: "Does a Jeddah pickup involve a Miqat stop?", answer: "A pickup in Jeddah does not by itself involve a Miqat stop. Whether a Miqat matters for you depends on where you travelled from and on your own religious circumstances, which we cannot advise on. If your plans include a stop, tell us when you book and we will plan it." },
      { question: "Is this transfer available 24/7?", answer: "Yes, we operate around the clock with flight tracking, so your driver is waiting even for late-night or delayed arrivals." },
    ],
  },
  "jeddah-airport-to-hilton-suites-makkah": {
    tldr: "A taxi from Jeddah Airport (JED) to Hilton Suites Makkah is about 80 km and takes roughly 1 hour. The fare is fixed, confirmed on WhatsApp available 24/7, with drop-off at the hotel in the Jabal Omar development, adjacent to the Haram.",
    tldrFacts: [
      { label: "Distance", value: "~80 km" },
      { label: "Time", value: "~1 hour" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Hilton Suites Makkah from Jeddah airport?", answer: "About 80 km — roughly a 1-hour drive on the Makkah Expressway. The hotel is in the Jabal Omar development, adjacent to Masjid al-Haram." },
      { question: "How much is a taxi from Jeddah airport to Hilton Suites Makkah?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, with SUVs and vans available for families and extra luggage. Confirmed before booking, no surge, tolls included." },
      { question: "Does a Jeddah pickup involve a Miqat stop?", answer: "A pickup in Jeddah does not by itself involve a Miqat stop. Whether a Miqat matters for you depends on where you travelled from and on your own religious circumstances, which we cannot advise on. If your plans include a stop, tell us when you book and we will plan it." },
      { question: "Is the vehicle suitable for families with luggage?", answer: "Yes, SUVs and vans are available with ample luggage space, ideal for families travelling to Hilton Suites Makkah." },
    ],
  },
  "jeddah-to-makkah": {
    tldr: "A taxi from Jeddah city to Makkah is about 85 km and takes around 1 hour 10 minutes. The fare is fixed, confirmed on WhatsApp available 24/7, with door-to-door pickup from any Jeddah hotel or address.",
    tldrFacts: [
      { label: "Distance", value: "~85 km" },
      { label: "Time", value: "~1 hr 10 min" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Jeddah from Makkah?", answer: "Jeddah city centre is about 85 km from Makkah — roughly a 1 hour 10 minute drive on the Makkah Expressway." },
      { question: "How much is a taxi from Jeddah to Makkah?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan. SUVs and vans are available for families and extra luggage. The price is confirmed before booking, with tolls included and no surge." },
      { question: "Can you pick me up from my Jeddah hotel?", answer: "Yes. We offer door-to-door pickup from any hotel, residence, or address in Jeddah and drop you directly at your Makkah hotel or close to Masjid al-Haram." },
      { question: "Does a Jeddah pickup involve a Miqat stop?", answer: "A pickup in Jeddah does not by itself involve a Miqat stop. Whether a Miqat matters for you depends on where you travelled from and on your own religious circumstances, which we cannot advise on. If your plans include a stop, tell us when you book and we will plan it." },
      { question: "Do you offer a taxi service from Jeddah to Mecca?", answer: "Yes, Taxi Saudi Arabia arranges private transfers from Jeddah to Makkah (Mecca) 24/7, with door-to-door pickup and prayer or rest stops on request." },
    ],
  },
  "jeddah-airport-to-jeddah-city": {
    tldr: "A taxi from Jeddah Airport (JED) to the city centre, Corniche, or Al-Balad takes about 20–35 minutes depending on your area. The fare is fixed, confirmed on WhatsApp with meet & greet at arrivals and 24/7 availability.",
    tldrFacts: [
      { label: "Distance", value: "~20 km" },
      { label: "Time", value: "~20–35 min" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Jeddah airport from the city centre?", answer: "King Abdulaziz International Airport (JED) is about 20 km from central Jeddah — roughly a 20–35 minute drive depending on whether you are heading to the Corniche, Al-Balad, or a business district." },
      { question: "How much is a taxi from Jeddah airport to the city?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, confirmed before you book, with no surge and tolls included. Larger vehicles are available for families and extra luggage." },
      { question: "Do you drop off at any Jeddah hotel?", answer: "Yes. We provide door-to-door drop-off at any hotel or address in Jeddah, including the Corniche, Al-Balad, Al-Hamra, and Obhur, with meet & greet at arrivals." },
      { question: "Is the airport taxi available for late-night arrivals?", answer: "Yes, we are available 24/7 and track your flight, so your driver is waiting at arrivals even for late-night or early-morning landings." },
    ],
  },
  "jeddah-to-haramain-station": {
    tldr: "A taxi from Jeddah to the Haramain High-Speed Railway station is about 15 km and takes roughly 25 minutes. The fare is fixed, confirmed on WhatsApp door-to-door with luggage help, so you can catch the train onward to Makkah or Madinah.",
    tldrFacts: [
      { label: "Distance", value: "~15 km" },
      { label: "Time", value: "~25 min" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "Where is the Haramain station in Jeddah?", answer: "The Haramain High-Speed Railway serves Jeddah, with a station at King Abdulaziz International Airport (JED). A taxi from central Jeddah takes about 25 minutes door-to-door." },
      { question: "How much is a taxi to the Haramain station in Jeddah?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, confirmed before booking, with help for your luggage so you make your train comfortably." },
      { question: "Can you get me to the station in time for my train?", answer: "Yes. We recommend booking with a buffer before departure; we track timing and provide door-to-door pickup so you reach the Haramain station with time to spare." },
      { question: "Should I take the train or a direct taxi to Makkah?", answer: "The Haramain train is fast between stations, but a direct taxi from Jeddah to Makkah is door-to-door with no station transfers. For pilgrims with luggage, the direct taxi is often more convenient." },
    ],
  },
  "jeddah-airport-to-madinah": {
    tldr: "A taxi from Jeddah Airport (JED) to Madinah is about 410 km and takes roughly 4 to 5 hours via the Haramain highway. The fare is confirmed on WhatsApp before booking, with comfortable vehicles for families and luggage, available 24/7 with rest stops on request.",
    tldrFacts: [
      { label: "Distance", value: "~410 km" },
      { label: "Time", value: "~4–5 hours" },
      { label: "Price", value: "Confirmed on WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How long does Jeddah airport to Madinah take by taxi?", answer: "The direct drive is about 410 km and takes roughly 4 to 5 hours via the Haramain highway, depending on traffic and rest stops." },
      { question: "How much is a taxi from Jeddah airport to Madinah?", answer: "The exact fare is confirmed on WhatsApp before booking, based on your vehicle choice — sedan, SUV, or van for families and luggage on this long-distance route. Tolls included, no surge." },
      { question: "Are rest stops included on the way to Madinah?", answer: "Yes. Brief stops for prayer, food, or refreshments are included on this long-distance transfer — just let your driver know." },
      { question: "Is the trip comfortable for families with luggage?", answer: "Yes. We provide spacious SUVs (e.g. GMC Yukon) and vans (e.g. Hyundai Staria) with ample luggage space, ideal for families travelling from JED to Madinah." },
    ],
  },
  "jeddah-to-madinah": {
    tldr: "A taxi from Jeddah to Madinah is about 420 km and takes roughly 4 to 5 hours via the Haramain highway. The fare is confirmed on WhatsApp before booking, door-to-door, with rest stops on request and 24/7 availability.",
    tldrFacts: [
      { label: "Distance", value: "~420 km" },
      { label: "Time", value: "~4–5 hours" },
      { label: "Price", value: "Confirmed on WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Jeddah from Madinah?", answer: "Jeddah is about 420 km from Madinah — roughly a 4 to 5 hour drive on the Haramain highway." },
      { question: "What is the taxi fare from Jeddah to Madinah (Madina)?", answer: "The exact fare is confirmed on WhatsApp before booking, based on your vehicle choice — sedan, SUV, or van for families. Tolls included, no surge." },
      { question: "Can you collect me from my Jeddah hotel?", answer: "Yes, we provide door-to-door pickup from any Jeddah hotel or address and drop you at your Madinah hotel near Masjid an-Nabawi." },
      { question: "Are prayer and rest stops included?", answer: "Yes. Short stops for prayer and refreshments are included on this long-distance route — just tell your driver." },
    ],
  },
  "makkah-to-jeddah-airport": {
    tldr: "A taxi from Makkah to Jeddah Airport (JED) is about 80 km and takes roughly 1 hour. The fare is fixed, confirmed on WhatsApp with pickup from your Makkah hotel and 24/7 availability — pre-book and allow buffer time before your flight.",
    tldrFacts: [
      { label: "Distance", value: "~80 km" },
      { label: "Time", value: "~1 hour" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How much is a taxi from Makkah to Jeddah airport?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, confirmed before booking, with larger SUVs and vans available for families and luggage. Tolls are included and there is no surge." },
      { question: "How long does Makkah to Jeddah airport take?", answer: "It is about 80 km and roughly a 1-hour drive. For departures we recommend leaving with extra buffer time, especially during Umrah, Hajj, and Ramadan seasons." },
      { question: "Can you pick up from my Makkah hotel near the Haram?", answer: "Yes. We collect you from your hotel as close to Masjid al-Haram as vehicles are permitted; during prayer-time road closures we use the nearest allowed checkpoint." },
      { question: "Is the airport transfer available late at night?", answer: "Yes, we are available 24/7. Pre-book your departure transfer so a driver is ready at your hotel at the agreed time, even for early-morning flights." },
    ],
  },
  // Rewritten 2026-12-20: "makkah to madinah taxi" (390 searches a month) showed
  // this page at ~80 and the distance page at ~57. Road name and "tolls" removed
  // (not verified); hotel-to-hotel and train comparison added.
  "makkah-to-madinah": {
    tldr: "A taxi from Makkah to Madinah is a private car from your Makkah hotel to your Madinah hotel, about 430 km and roughly 4 to 5 hours by road. The driver loads your luggage, stops for prayer and rest when you ask, and drops you at the nearest permitted point to your hotel near the Prophet's Mosque. The fare for the whole car is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~430 km" },
      { label: "Time", value: "~4–5 hours" },
      { label: "Pickup", value: "Your Makkah hotel" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How much is a taxi from Makkah to Madinah?", answer: "The fare depends on the vehicle and the date. Send your Makkah hotel, your Madinah hotel, the number of people and bags on WhatsApp and we confirm one fixed fare for the whole car before you book. A sedan suits up to three people; a GMC Yukon XL or Hyundai Staria suits families." },
      { question: "How long does a taxi from Makkah to Madinah take?", answer: "About 430 km, roughly 4 to 5 hours of driving, plus any prayer, meal or rest stops you want. Allow more time in Ramadan and peak Umrah weeks." },
      { question: "Can you take us from our Makkah hotel to our Madinah hotel?", answer: "Yes, that is how most people book it. The driver collects you at your Makkah hotel (or the nearest permitted point near the Haram) and drops you at your Madinah hotel or the nearest permitted point near the Prophet's Mosque." },
      { question: "Private car or the Haramain train?", answer: "The train is quick for one or two people with light bags, but it runs station to station, so you still need a car at each end. A private car goes hotel to hotel with all your luggage in one vehicle, which usually suits families, elders and groups better." },
      { question: "Which car suits a family of seven with luggage?", answer: "A GMC Yukon XL seats up to seven with luggage, and a Hyundai Staria suits larger families, through our partner network. Tell us the number of people and large bags and we confirm the car for your date." },
      { question: "Can we stop for prayer or rest on the way?", answer: "Yes. Tell the driver when you want to stop for prayer, food or rest; these stops are part of the trip." },
      { question: "Can we book the return or Ziyarat in Madinah too?", answer: "Yes. Ask for Madinah to Makkah, Madinah Ziyarat or a Madinah airport drop in the same message and we quote them together." },
    ],
  },
  "makkah-to-jeddah": {
    tldr: "A taxi from Makkah to Jeddah city is about 85 km and takes around 1 hour 10 minutes. The fare is fixed, confirmed on WhatsApp door-to-door from your Makkah hotel to any address in Jeddah, available 24/7.",
    tldrFacts: [
      { label: "Distance", value: "~85 km" },
      { label: "Time", value: "~1 hr 10 min" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Makkah from Jeddah?", answer: "Makkah to Jeddah city is about 85 km — roughly a 1 hour 10 minute drive on the Makkah Expressway." },
      { question: "How much is a taxi from Makkah to Jeddah?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, confirmed before booking, with no surge and tolls included." },
      { question: "Can you drop me at any address in Jeddah?", answer: "Yes. We provide door-to-door drop-off anywhere in Jeddah — hotels, the Corniche, Al-Balad, Obhur, or a residence." },
      { question: "Is the Makkah to Jeddah taxi available 24/7?", answer: "Yes, we operate around the clock with fixed pricing and pickup from your Makkah hotel." },
    ],
  },
  "makkah-to-taif": {
    tldr: "A taxi from Makkah to Taif is about 90 km and takes roughly 1 hour 10 minutes via the scenic Al Hada mountain road. The fare is fixed, confirmed on WhatsApp with experienced drivers for the winding ascent.",
    tldrFacts: [
      { label: "Distance", value: "~90 km" },
      { label: "Time", value: "~1 hr 10 min" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Makkah from Taif?", answer: "Makkah to Taif is about 90 km — roughly a 1 hour 10 minute drive, often via the scenic Al Hada mountain road." },
      { question: "How much is a taxi from Makkah to Taif?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, confirmed before booking, with SUVs available for families." },
      { question: "Is the Al Hada mountain road safe by taxi?", answer: "Al Hada is a steep, winding climb; you can also request the longer, gentler Al Sail road if you prefer." },
      { question: "Can I do a Taif day trip from Makkah?", answer: "Yes. We offer round-trip and hourly hire so you can visit Taif's rose farms, Al Hada, and cable car with waiting time included." },
    ],
  },
  "madinah-airport-to-city": {
    tldr: "A taxi from Madinah Airport (MED) to the central hotels near Masjid an-Nabawi is about 20 km and takes roughly 25 minutes. The fare is fixed, confirmed on WhatsApp with meet & greet at arrivals and 24/7 availability.",
    tldrFacts: [
      { label: "Distance", value: "~20 km" },
      { label: "Time", value: "~25 min" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Madinah airport from the city centre?", answer: "Prince Mohammad Bin Abdulaziz Airport (MED) is about 20 km from the Central Area (Markazia) hotels — roughly a 25-minute drive." },
      { question: "How much is a taxi from Madinah airport to my hotel?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, confirmed before booking, with meet & greet at arrivals and larger vehicles for families." },
      { question: "Will the driver meet me at arrivals?", answer: "Yes. We track your flight and your driver waits in the arrivals hall, then helps with your luggage to the car." },
      { question: "Is the airport transfer available for late-night flights?", answer: "Yes, we are available 24/7, so your driver is ready even for late-night or early-morning arrivals at MED." },
      { question: "Is there a car service or cab from Madinah airport?", answer: "Yes. A pre-booked private car from our partner network meets you at Prince Mohammad Bin Abdulaziz Airport (MED) arrivals and drives you directly to your Madinah hotel, with the fare confirmed on WhatsApp first." },
    ],
  },
  "madinah-to-makkah": {
    tldr: "A taxi from Madinah to Makkah is about 430 km and takes roughly 4 to 5 hours via the Haramain highway. The fare is fixed, confirmed on WhatsApp door-to-door with prayer and rest stops, ideal for completing your Umrah journey.",
    tldrFacts: [
      { label: "Distance", value: "~430 km" },
      { label: "Time", value: "~4–5 hours" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Madinah from Makkah?", answer: "Madinah to Makkah is about 430 km — roughly a 4 to 5 hour drive on the Haramain highway, depending on traffic and rest stops." },
      { question: "How much is a taxi from Madinah to Makkah?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan. For families and luggage we recommend an SUV or van; the price is confirmed before booking with tolls included." },
      { question: "Do I need to enter Ihram travelling from Madinah to Makkah?", answer: "Yes, if you intend Umrah you enter Ihram at the Miqat of Dhul Hulaifah (Abyar Ali) near Madinah. Your driver can stop there so you assume Ihram before continuing to Makkah." },
      { question: "Are prayer and rest stops included?", answer: "Yes. With a private transfer your driver includes stops for prayer, food, and rest on the long-distance journey between the two Holy Cities." },
    ],
  },
  "madinah-airport-to-makkah": {
    // Strengthened 2026-10-02 (replaces the proposed blog article "Madinah Airport
    // to Makkah", which would have cannibalised this page). Time corrected to
    // routes.ts (450 km / 260 min); removed "track your flight" + "tolls included".
    tldr: "A private transfer from Madinah Airport (MED) to Makkah is about 450 km and takes roughly 4 hours 20 minutes of driving, plus a stop at the Dhul Hulaifah (Abyar Ali) Miqat to enter Ihram. The fare is fixed and confirmed on WhatsApp before booking; share your flight number and we check it before pickup.",
    tldrFacts: [
      { label: "Distance", value: "~450 km" },
      { label: "Drive", value: "~4 hr 20 min + Miqat stop" },
      { label: "Miqat", value: "Abyar Ali (Dhul Hulaifah)" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How long is Madinah airport to Makkah by car?", answer: "About 450 km — roughly 4 hours 20 minutes of driving from Prince Mohammad bin Abdulaziz Airport (MED), plus time at the Miqat and any rest stop." },
      { question: "How much is the Madinah airport to Makkah transfer?", answer: "The fare is fixed and confirmed on WhatsApp before booking. It depends on the vehicle (sedan, SUV or van) and any stops — not on traffic or the time you land." },
      { question: "Where do we enter Ihram on the way?", answer: "Travelling from Madinah to Makkah for Umrah, the Miqat is Dhul Hulaifah (Abyar Ali), on the southern edge of Madinah — early in the journey. Many pilgrims change at the airport or at the mosque, pray, make their intention and continue. Tell us you need the stop when you book." },
      { question: "Should we go straight to Makkah after landing, or stay in Madinah first?", answer: "Both are common. Going straight works if you are rested; after a long overnight flight, many families spend a night or more in Madinah first and travel to Makkah later, still passing Abyar Ali." },
      { question: "Is the Haramain train an alternative?", answer: "Yes, from Madinah station — but the station is not at the airport or the Haram, and Makkah station is not beside the Haram either, so you need a car at both ends. With luggage or children, a direct car is usually simpler." },
      { question: "Which vehicle should a family choose?", answer: "For four hours with Umrah luggage, most families take a full-size SUV (up to 7 passengers) or a van, which has more luggage space and is easier for older relatives." },
      { question: "Is this a good option after a late flight into Madinah?", answer: "Yes. Bookings run 24/7; share your flight number and we check it before pickup so the transfer is planned around your actual arrival." },
    ],
  },

  "madinah-to-jeddah-airport": {
    tldr: "A taxi from Madinah to Jeddah Airport (JED) is about 410 km and takes roughly 4 to 5 hours via the Haramain highway. The fare is confirmed on WhatsApp before booking, door-to-door from your Madinah hotel, with rest stops on request.",
    tldrFacts: [
      { label: "Distance", value: "~410 km" },
      { label: "Time", value: "~4–5 hours" },
      { label: "Price", value: "Confirmed on WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Madinah from Jeddah airport?", answer: "Madinah to King Abdulaziz International Airport (JED) is about 410 km — roughly a 4 to 5 hour drive on the Haramain highway." },
      { question: "What is the taxi fare from Madinah to Jeddah airport?", answer: "The exact fare is confirmed on WhatsApp before booking, based on your vehicle choice — sedan, SUV, or van for families and luggage. Tolls included." },
      { question: "Can you collect me from my Madinah hotel for the airport?", answer: "Yes, we provide door-to-door pickup from your Madinah hotel after Ziyarah and take you directly to Jeddah Airport for your flight." },
      { question: "Should I leave extra time for this departure?", answer: "Yes. For a long-distance airport transfer we recommend departing with comfortable buffer time before check-in, especially during Hajj and Ramadan seasons." },
    ],
  },

  // ─── Jeddah corridors ───
  "jeddah-to-taif": {
    tldr: "A taxi from Jeddah to Taif is about 170 km and takes around 2 hours via the Al Hada mountain road. The fare is fixed, confirmed on WhatsApp with experienced drivers for the scenic, winding climb to the City of Roses.",
    tldrFacts: [
      { label: "Distance", value: "~170 km" },
      { label: "Time", value: "~2 hours" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How long is the taxi from Jeddah to Taif?", answer: "Jeddah to Taif is about 170 km and takes roughly 2 hours, climbing the scenic Al Hada mountain road to the cool highlands of Taif." },
      { question: "How much is a taxi from Jeddah to Taif?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, with SUVs and vans available. The exact price is confirmed before booking, with no surge." },
      { question: "Is the Al Hada mountain road safe by taxi?", answer: "Yes. Our drivers are experienced on the steep, winding Al Hada route. An SUV is a comfortable choice for families on the climb." },
    ],
  },
  "jeddah-airport-to-taif": {
    tldr: "A taxi from Jeddah Airport (JED) to Taif is about 180 km and takes roughly 2 hours 10 minutes. The fare is fixed, confirmed on WhatsApp with meet & greet at arrivals and a direct transfer up the Al Hada road.",
    tldrFacts: [
      { label: "Distance", value: "~180 km" },
      { label: "Time", value: "~2 hr 10 min" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Jeddah airport from Taif?", answer: "King Abdulaziz International Airport (JED) is about 180 km from Taif — roughly a 2 hour 10 minute drive via the Al Hada mountain road." },
      { question: "How much is the Jeddah airport to Taif taxi?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, confirmed before booking. SUVs and vans are available for families and luggage. " },
      { question: "Is meet & greet included at Jeddah airport?", answer: "Yes. We track your flight and the driver waits at arrivals, then takes you directly to Taif, 24/7." },
    ],
  },
  "jeddah-to-riyadh": {
    tldr: "A taxi from Jeddah to Riyadh is about 950 km and takes roughly 9 hours across the Kingdom. The fare is fixed, confirmed on WhatsApp door-to-door, with rest and prayer stops included for the long-distance journey.",
    tldrFacts: [
      { label: "Distance", value: "~950 km" },
      { label: "Time", value: "~9 hours" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How long is the drive from Jeddah to Riyadh?", answer: "Jeddah to Riyadh is about 950 km — roughly a 9-hour drive on Highway 40. We include rest and prayer stops along the way." },
      { question: "How much is a taxi from Jeddah to Riyadh?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, with SUVs and vans for families and luggage. The price is confirmed before booking, with no surge." },
      { question: "Is a one-way long-distance transfer comfortable?", answer: "Yes. We use comfortable, air-conditioned vehicles and the driver takes rest stops, making the long cross-Kingdom journey far easier than self-driving." },
    ],
  },
  "jeddah-to-kaec": {
    tldr: "A taxi from Jeddah to King Abdullah Economic City (KAEC) is about 120 km and takes around 1 hour 20 minutes on the coastal highway. The fare is fixed, confirmed on WhatsApp ideal for business visits to the King Abdullah Port and industrial zones.",
    tldrFacts: [
      { label: "Distance", value: "~120 km" },
      { label: "Time", value: "~1 hr 20 min" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is KAEC from Jeddah?", answer: "King Abdullah Economic City (KAEC) is about 120 km north of Jeddah on the Red Sea coastal highway — roughly a 1 hour 20 minute drive." },
      { question: "How much is a taxi from Jeddah to KAEC?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, confirmed before booking. Corporate sedans and SUVs are available for business travel." },
      { question: "Do you serve King Abdullah Port and business visitors?", answer: "Yes. We provide corporate transfers to KAEC for the port, industrial zones, and business meetings, with professional drivers 24/7." },
    ],
  },
  "jeddah-airport-to-kaec": {
    tldr: "A taxi from Jeddah Airport (JED) to King Abdullah Economic City (KAEC) is about 100 km and takes around 1 hour 10 minutes. The fare is fixed, confirmed on WhatsApp with meet & greet at arrivals for business travellers.",
    tldrFacts: [
      { label: "Distance", value: "~100 km" },
      { label: "Time", value: "~1 hr 10 min" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is KAEC from Jeddah airport?", answer: "King Abdullah Economic City is about 100 km from King Abdulaziz International Airport (JED) — roughly a 1 hour 10 minute drive on the coastal highway." },
      { question: "How much is the Jeddah airport to KAEC taxi?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, confirmed before booking, with corporate sedans and SUVs available for business travellers." },
      { question: "Is the driver waiting at the airport?", answer: "Yes. We track your flight and the driver meets you at arrivals, then takes you directly to KAEC, 24/7." },
    ],
  },
  "jeddah-to-yanbu": {
    tldr: "A taxi from Jeddah to Yanbu is about 330 km and takes roughly 3 hours on the Red Sea coastal highway. The fare is fixed, confirmed on WhatsApp door-to-door, suitable for divers, business visitors, and onward pilgrim travel.",
    tldrFacts: [
      { label: "Distance", value: "~330 km" },
      { label: "Time", value: "~3 hours" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Jeddah from Yanbu?", answer: "Jeddah to Yanbu is about 330 km — roughly a 3-hour drive along the Red Sea coastal highway." },
      { question: "How much is a taxi from Jeddah to Yanbu?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, with SUVs and vans available. The price is confirmed before booking, with no surge." },
      { question: "Do you serve both Yanbu city and the Industrial City?", answer: "Yes. Tell us whether you need Yanbu Al-Bahr (the city) or Yanbu Industrial City, as the two areas are far apart, and the driver will take you directly." },
    ],
  },

  // ─── Riyadh corridors ───
  "riyadh-airport-to-city": {
    tldr: "A taxi from Riyadh Airport (RUH) to the city is about 35 km and takes around 45 minutes. The fare is fixed, confirmed on WhatsApp with meet & greet at arrivals and direct drop-off to any Riyadh district, 24/7.",
    tldrFacts: [
      { label: "Distance", value: "~35 km" },
      { label: "Time", value: "~45 min" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How much is a taxi from Riyadh airport to the city?", answer: "The fare is fixed, confirmed on WhatsApp to central Riyadh districts like Olaya or KAFD. King Khalid International Airport (RUH) is about 35 km from the centre, roughly a 45-minute drive." },
      { question: "Is there a taxi at Riyadh airport 24/7?", answer: "Yes. We operate around the clock at RUH and track your flight, so the driver waits at arrivals even for late or delayed flights." },
      { question: "Can the driver take me to any Riyadh district?", answer: "Yes — KAFD, Olaya, the Diplomatic Quarter, and all other districts. Share your exact address when booking so the driver plans the best route." },
    ],
  },
  "riyadh-to-dammam": {
    tldr: "A private transfer from Riyadh to Dammam covers about 410 km and takes around 4 hours, door-to-door on Highway 40. Travel by private sedan, SUV or van with a professional chauffeur, with your fare confirmed on WhatsApp before booking — popular with executives and families travelling to the Eastern Province and the Aramco/Dhahran corridor.",
    tldrFacts: [
      { label: "Distance", value: "~410 km" },
      { label: "Time", value: "~4 hours" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How long is the taxi from Riyadh to Dammam?", answer: "Riyadh to Dammam is about 410 km — roughly a 4-hour drive on Highway 40, with rest stops on request." },
      { question: "How much is a taxi from Riyadh to Dammam?", answer: "Fares are confirmed on WhatsApp for a sedan, with SUVs and vans available. Message us on WhatsApp with your travel date and passenger count for a clear quote before booking, with no surge." },
      { question: "Can I book a corporate car for this route?", answer: "Yes. We arrange executive sedans and SUVs with professional drivers for the Riyadh–Dammam corporate corridor — useful for meetings in Dhahran, Al Khobar, or Jubail — with hourly and one-way options." },
      { question: "What is the distance between Riyadh and Dammam?", answer: "The distance between Riyadh and Dammam is about 410 km by road, a roughly 4-hour drive on Highway 40." },
      { question: "Can the driver continue on to Khobar, Dhahran, or Jubail after Dammam?", answer: "Yes. Since Dammam, Al Khobar, Dhahran, and Jubail form one Eastern Province service area, you can extend your trip to any of these cities at booking — just mention your final destination when requesting a quote." },
      { question: "Can I book a private car or chauffeur from Riyadh to Dammam instead of a taxi?", answer: "Yes. Alongside a standard taxi, we offer a pre-booked private car from Riyadh to Dammam with a professional chauffeur — an executive sedan, SUV or van reserved just for you and your group, door-to-door. Share your travel date and passenger count on WhatsApp for a fare before booking." },
      { question: "Can I book a return taxi from Dammam to Riyadh?", answer: "Yes. We arrange the Dammam to Riyadh direction as well as Riyadh to Dammam — one-way or same-day return, door-to-door by private sedan, SUV or van. Send your pickup point in Dammam (or Khobar/Dhahran), travel date and passenger count on WhatsApp and we confirm the fare before booking." },
      { question: "Is a private transfer from Riyadh to Dammam available 24/7?", answer: "Yes. You can book at any time of day or night and a professional driver is ready at the time you set — useful for early business departures and late arrivals across the Eastern Province." },
    ],
  },
  "dammam-airport-to-jubail": {
    tldr: "A taxi from King Fahd International Airport (DMM) to Jubail is about 90 km and takes roughly 65 minutes. The fare is fixed, confirmed on WhatsApp with corporate accounts available for contractors and companies operating in Jubail Industrial City.",
    tldrFacts: [
      { label: "Distance", value: "~90 km" },
      { label: "Time", value: "~65 minutes" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How long does the trip from Dammam airport to Jubail take?", answer: "The drive is about 90 km and takes roughly 65 minutes, depending on traffic and shift-change hours around the industrial city." },
      { question: "How much is a taxi from Dammam airport to Jubail?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, with SUVs and vans available for groups and equipment. The price is confirmed before booking, with no surge." },
      { question: "Do you offer corporate accounts for Jubail Industrial City?", answer: "Yes. Contractors and companies operating in Jubail Industrial City I & II can set up monthly corporate billing instead of paying per trip — message us on WhatsApp to arrange an account." },
      { question: "Can the driver access restricted plant gates in Jubail?", answer: "Share your company name and site/gate location when booking so the driver can plan the correct access route — some plants have restricted entry points and ID checks." },
    ],
  },
  "dammam-airport-to-dhahran": {
    tldr: "A taxi from King Fahd International Airport (DMM) to Dhahran is about 50 km and takes roughly 40 minutes. The fare is fixed, confirmed on WhatsApp with corporate accounts available for Saudi Aramco and KFUPM visitors.",
    tldrFacts: [
      { label: "Distance", value: "~50 km" },
      { label: "Time", value: "~40 minutes" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How long does the trip from Dammam airport to Dhahran take?", answer: "The drive is about 50 km and takes roughly 40 minutes." },
      { question: "How much is a taxi from Dammam airport to Dhahran?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, with SUVs and vans available. The price is confirmed before booking, with no surge." },
      { question: "Do you offer corporate accounts for Saudi Aramco or KFUPM?", answer: "Yes. Contractors, consultants, and companies working with Saudi Aramco, KFUPM, or based in Dhahran Techno Valley can set up monthly corporate billing instead of paying per trip — message us on WhatsApp to arrange an account." },
      { question: "Can the driver pick up visitors from inside Aramco or KFUPM gates?", answer: "Share your host company, badge type, and gate name when booking so the driver can plan the correct visitor entry point — some facilities require advance notice for access." },
    ],
  },
  "dhahran-to-dammam-airport": {
    tldr: "A taxi from Dhahran to King Fahd International Airport (DMM) is about 50 km and takes roughly 40 minutes. The fare is fixed, confirmed on WhatsApp with meet & greet pickup from Saudi Aramco, KFUPM, or any Dhahran hotel or address.",
    tldrFacts: [
      { label: "Distance", value: "~50 km" },
      { label: "Time", value: "~40 minutes" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Dhahran from Dammam airport?", answer: "Dhahran is about 50 km from King Fahd International Airport (DMM) — roughly a 40-minute drive, traffic permitting." },
      { question: "How much is a taxi from Dhahran to the airport?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, confirmed before booking, with larger vehicles available for groups and luggage." },
      { question: "Can you collect me from Saudi Aramco or KFUPM for my flight?", answer: "Yes, we provide door-to-door pickup from Aramco facilities, KFUPM, Dhahran Techno Valley, or any hotel or address in Dhahran, timed to your flight." },
    ],
  },
  "riyadh-to-alkhobar": {
    tldr: "A taxi from Riyadh to Al Khobar is about 400 km and takes roughly 3 hours 40 minutes on Highway 40. The fare is fixed, confirmed on WhatsApp door-to-door to the Eastern Province waterfront city.",
    tldrFacts: [
      { label: "Distance", value: "~400 km" },
      { label: "Time", value: "~3 hr 40 min" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Riyadh from Al Khobar?", answer: "Riyadh to Al Khobar is about 400 km — roughly a 3 hour 40 minute drive on Highway 40 towards the Eastern Province." },
      { question: "How much is a taxi from Riyadh to Al Khobar?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, confirmed before booking, with SUVs and vans for families and luggage." },
      { question: "Does this route also serve Dammam and Dhahran?", answer: "Yes. Al Khobar, Dammam, and Dhahran form one metro area, so we can drop you anywhere across the three cities — just confirm your district." },
    ],
  },
  // Added 2026-12-14. Distance/time are estimates (see routes.ts comment); the
  // copy says "about" and names the range. Business facts as for dammam-to-riyadh.
  // Added 2026-12-14. Figures match routes.ts (950 km, ~8 h driving; Himmera
  // 954 km / 7h49, Rome2Rio ~946 km). No fare approved, no road number claimed.
  "riyadh-to-abha": {
    tldr: "A private car from Riyadh to Abha is about 950 km by road, roughly 8 hours of driving plus rest and prayer stops, south-west to the Asir mountains. The driver collects you from your home or hotel in Riyadh and takes you to Abha city, Khamis Mushait or Al Soudah. The car is for your party only, and the fare is fixed and confirmed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~950 km" },
      { label: "Driving time", value: "~8 hours + stops" },
      { label: "Drop-offs", value: "Abha · Khamis Mushait · Al Soudah" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Abha from Riyadh by road?", answer: "About 950 km. That is roughly 8 hours of driving, so with rest and prayer stops most families should plan on a full day on the road." },
      { question: "Is a private car better than flying from Riyadh to Abha?", answer: "The flight is quicker in the air. A private car makes sense when you are five or more people, carry a lot of luggage, travel with older relatives or small children, or want to stop where you like. It also takes you door to door, with no airport transfers at either end." },
      { question: "Can we stop on the way?", answer: "Yes. Rest, meal and prayer stops are part of a drive this long. Tell us if you want a particular stop and we include it in the plan." },
      { question: "Can you drop us in Khamis Mushait or Al Soudah instead of Abha city?", answer: "Yes. Khamis Mushait is next to Abha and Al Soudah is up in the mountains above the city. Give us the exact address or hotel when you ask for a quote." },
      { question: "Do you have a car for seven people with luggage?", answer: "Yes. A GMC Yukon XL seats up to seven with luggage, and a Hyundai Staria suits larger families, through our partner network. Tell us the number of people and bags and we confirm the right car for your date." },
      { question: "When should we book for the summer?", answer: "Abha is a summer holiday destination, so June to August is the busiest time. Booking a few weeks ahead gives you the widest choice of vehicles." },
      { question: "How do I pay, and can I cancel?", answer: "You can pay cash to the driver or by bank transfer, and an electronic receipt is available on request. Cancellation is free up to 24 hours before pickup." },
    ],
  },
  // Added 2026-12-19 (Riyadh plan). Figures match routes.ts and its source comment.
  // No fare, no road number, no border-time promise.
  "riyadh-to-albaha": {
    tldr: "A private car from Riyadh to Al Baha is about 900 km by road, around 10 to 11 hours of driving, south-west to the Sarawat mountains. The driver collects you from your home or hotel in Riyadh and takes you to Al Baha city or another town in the region, with rest and prayer stops planned with you. The car is for your party only and the fare is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~900 km" },
      { label: "Driving time", value: "~10–11 hours + stops" },
      { label: "Drop-off", value: "Al Baha city · region towns" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Al Baha from Riyadh by road?", answer: "About 900 km, which route planners put at around 10 to 11 hours of driving. With rest, meal and prayer stops, plan on a full day on the road." },
      { question: "Is a private car better than flying to Al Baha?", answer: "Flying is faster for one or two people with light bags. A private car suits families, groups and heavy luggage, and it goes door to door with no airport transfers at either end." },
      { question: "Can you drop us outside Al Baha city?", answer: "Yes. Give us the exact town, village or hotel in the Al Baha region when you ask for a quote and the driver takes you there." },
      { question: "Which car suits a family of seven?", answer: "A GMC Yukon XL seats up to seven with luggage, and a Hyundai Staria suits larger families, through our partner network. Tell us the number of people and bags and we confirm the car for your date." },
      { question: "Can we split the trip with an overnight stop?", answer: "If you would rather not do the whole drive in one day, say so when you ask for a quote and we plan it with you." },
    ],
  },
  "riyadh-to-hafar-al-batin": {
    tldr: "A private car from Riyadh to Hafar Al Batin is about 505 km by road and roughly 6 hours of driving, north-east towards the Kuwait and Iraq borders. The driver collects you anywhere in Riyadh and takes you door to door, one way or with a return trip. The fare for the whole car is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~505 km" },
      { label: "Driving time", value: "~6 hours" },
      { label: "Booked as", value: "One way or return" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Hafar Al Batin from Riyadh?", answer: "About 505 km by road, roughly 6 hours of driving, plus any rest and prayer stops you want." },
      { question: "Can I book the return from Hafar Al Batin to Riyadh too?", answer: "Yes. Book both legs together or the return on its own; tell us the dates and times and we quote each leg." },
      { question: "Can you pick up from King Khalid International Airport?", answer: "Yes. Share your flight number and the driver meets you at arrivals in Riyadh, then drives straight to Hafar Al Batin." },
      { question: "Which cars are available?", answer: "Executive sedans for one to three people, and a GMC Yukon XL or Hyundai Staria for families and groups with luggage, through our partner network. The car is confirmed for your date when we quote." },
      { question: "Can my company book regular trips?", answer: "Yes. Email the company name, the dates and the number of trips and the quote comes back in writing." },
    ],
  },
  "riyadh-to-arar": {
    tldr: "A private car from Riyadh to Arar, capital of the Northern Borders region, is about 1,060 km by road, around 11 to 11.5 hours of driving. That is a full day on the road, so the driver agrees the departure time and the rest and prayer stops with you before you set off. The car is yours alone, door to door, with one fixed fare on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~1,060 km" },
      { label: "Driving time", value: "~11–11.5 hours + stops" },
      { label: "Region", value: "Northern Borders" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Arar from Riyadh by car?", answer: "About 1,060 km, which route planners put at around 11 to 11.5 hours of driving. With stops it is a full day, so an early start is best." },
      { question: "Why take a private car instead of flying to Arar?", answer: "Flying is quicker for one person travelling light. A car makes sense for families, groups, heavy luggage or when you want to leave from your door at your own time." },
      { question: "Can we stop on the way?", answer: "Yes. Rest, meal and prayer stops are part of a drive this long. Tell us any stop you want and we include it in the plan." },
      { question: "Can we split the trip with an overnight stop?", answer: "If you would rather not do the whole drive in one day, say so when you ask for a quote and we plan it with you." },
      { question: "Which car do you recommend for a long drive?", answer: "For comfort over a full day, a GMC Yukon XL or a Hyundai Staria for families, or an executive sedan for one to three people, through our partner network. The car is confirmed when we quote." },
    ],
  },
  "riyadh-to-sakaka": {
    tldr: "A private car from Riyadh to Sakaka, capital of the Al Jouf region, is about 870 km by road, a full day of driving north-west. The driver collects you in Riyadh and takes you door to door to Sakaka or nearby towns such as Dumat Al Jandal, with rest and prayer stops planned with you. The fare for the whole car is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~870 km" },
      { label: "Trip", value: "A full day on the road" },
      { label: "Drop-off", value: "Sakaka · Al Jouf towns" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Sakaka from Riyadh?", answer: "About 870 km by road. With rest and prayer stops it is a full day, so most travellers leave early in the morning." },
      { question: "Can you drop us in Dumat Al Jandal or elsewhere in Al Jouf?", answer: "Yes. Give us the exact town or address when you ask for a quote and the driver takes you there." },
      { question: "Is a private car better than flying to Al Jouf?", answer: "For one person with light bags, flying is quicker. A private car suits families, groups and heavy luggage, and saves the airport transfers at both ends." },
      { question: "Can we split the trip with an overnight stop?", answer: "If you would rather not do the whole drive in one day, say so when you ask for a quote and we plan it with you." },
      { question: "Which cars are available?", answer: "Executive sedans, a GMC Yukon XL for up to seven with luggage, and a Hyundai Staria for larger families, through our partner network. The car is confirmed for your date when we quote." },
    ],
  },
  "riyadh-to-alkharj": {
    tldr: "A private car from Riyadh to Al Kharj is about 100 km south-east, roughly 1 hour 15 minutes to 1 hour 30 minutes depending on traffic and where in Riyadh you start. Book it one way, or keep the car for a same-day return after your visit, appointment or meeting. The fare is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~100 km" },
      { label: "Time", value: "~1 hr 15 – 1 hr 30" },
      { label: "Booked as", value: "One way or same-day return" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How long is the drive from Riyadh to Al Kharj?", answer: "About 100 km, roughly 1 hour 15 minutes to 1 hour 30 minutes. Rush hour on the way out of Riyadh can add to that." },
      { question: "Can the driver wait and bring me back the same day?", answer: "Yes. Tell us when you want to leave Riyadh and roughly when you expect to head back, and we quote the whole return trip as one fare." },
      { question: "Can you pick up from King Khalid International Airport?", answer: "Yes. Share your flight number and the driver meets you at arrivals and drives straight to Al Kharj." },
      { question: "Which car should I book?", answer: "A sedan for up to three people, or a GMC Yukon XL or Hyundai Staria for families and groups, through our partner network. The car is confirmed for your date when we quote." },
      { question: "Can my company book regular trips between Riyadh and Al Kharj?", answer: "Yes. Email the company name, the dates and the number of trips and the quote comes back in writing." },
    ],
  },
  "riyadh-to-muscat": {
    tldr: "A private car from Riyadh to Muscat is about 1,300 km by road, around 14 to 15 hours of driving plus border time. The direct land route between Saudi Arabia and Oman is the Empty Quarter road to the Rub' Al Khali crossing, with Ramlat Khaylah on the Omani side; we confirm the exact route and border plan with your quote. Vehicle border fees are included in the fixed fare. Every passenger needs their own valid passport and permission to enter Oman.",
    tldrFacts: [
      { label: "Distance", value: "~1,300 km" },
      { label: "Driving time", value: "~14–15 hours + border" },
      { label: "Border", value: "Rub' Al Khali – Ramlat Khaylah" },
      { label: "Fare", value: "On WhatsApp, border fees included" },
    ],
    faqs: [
      { question: "How far is Muscat from Riyadh by road?", answer: "About 1,300 km, which route planners put at around 14 to 15 hours of driving, plus time at the border. It is a long trip, so we plan the departure time and stops with you." },
      { question: "Which border do you cross between Saudi Arabia and Oman?", answer: "The direct land link is the Empty Quarter road to the Rub' Al Khali border crossing, with Ramlat Khaylah on the Omani side. We confirm the route and border plan when we quote." },
      { question: "What documents do I need?", answer: "Each passenger needs a valid passport and permission to enter Oman, and residents of Saudi Arabia need the right exit and re-entry papers. We do not arrange visas, so check official sources before you travel." },
      { question: "Are border fees included?", answer: "Yes. Vehicle border crossing fees are included in the fixed fare." },
      { question: "Can we split the trip with an overnight stop?", answer: "If you would rather not do the whole drive in one day, say so when you ask for a quote and we plan it with you." },
    ],
  },
  // Added 2026-12-19 (Dammam plan). Figures match routes.ts and its source comment.
  // No fare, no road number, no cancellation promise.
  "dammam-to-jubail": {
    tldr: "A private car from Dammam to Jubail is about 95 km and roughly an hour of driving, north along the Gulf coast. The driver collects you from your home, hotel or office in Dammam, Al Khobar or Dhahran and takes you to Jubail City, Jubail Industrial City or the site gate your host gives. The car is for your party only, and the fare is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~95 km" },
      { label: "Driving time", value: "~1 hour" },
      { label: "Drop-off", value: "Jubail City · Industrial City" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Jubail from Dammam?", answer: "About 95 km from central Dammam, roughly an hour of driving. From Al Khobar or Dhahran it is a little further, around 100 to 105 km. Traffic at shift changes can add time." },
      { question: "How much is a taxi from Dammam to Jubail?", answer: "The fare depends on the vehicle, your exact pickup and drop-off, and whether you need a return. Send them on WhatsApp and we confirm one fixed fare for the whole car before you book. There is no meter and no surge." },
      { question: "Can you drop me at a plant gate or camp in Jubail Industrial City?", answer: "Yes. Give us the company and site name when you ask for a quote and we agree the drop-off point in advance. Site access is arranged by your host, so the driver goes to the gate or point your host gives." },
      { question: "Can I book a same-day return?", answer: "Yes. Tell us your meeting or shift times and the driver comes back for you, or waits if the visit is short. Both legs are quoted together." },
      { question: "Can my company book regular runs between Dammam and Jubail?", answer: "Yes. Email the company name, the days, the pickup points and the number of people, and the quote comes back in writing." },
      { question: "Can you pick up from King Fahd International Airport instead?", answer: "Yes. Arrivals at DMM going straight to Jubail have their own airport transfer page; share your flight number and the driver meets you at arrivals." },
    ],
  },
  "jubail-to-dammam": {
    tldr: "A private car from Jubail to Dammam is about 95 km and roughly an hour of driving, south along the Gulf coast. The driver collects you from your home, camp, hotel or site gate in Jubail and takes you to your address in Dammam, Al Khobar or Dhahran, such as a hospital appointment, a mall or the Corniche. The car is for your party only, and the fare is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~95 km" },
      { label: "Driving time", value: "~1 hour" },
      { label: "Drop-off", value: "Dammam · Khobar · Dhahran" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How long is the drive from Jubail to Dammam?", answer: "About 95 km to central Dammam, roughly an hour. Al Khobar is a little further south, around 100 to 105 km from Jubail." },
      { question: "How much is a taxi from Jubail to Dammam?", answer: "The fare depends on the vehicle, your exact pickup and drop-off, and whether the driver brings you back. Send them on WhatsApp and we confirm one fixed fare for the whole car before you book." },
      { question: "Can the driver wait while I finish an appointment in Dammam or Al Khobar?", answer: "Yes. Book a return and tell us roughly how long you need. The driver waits nearby or comes back at the agreed time, and both legs are in one fare." },
      { question: "Can you collect me from a camp or a plant gate?", answer: "Yes. Send the company and site name when you ask for a quote and we agree the pickup point with you in advance. Site access is arranged by your host." },
      { question: "I have a flight from Dammam airport. Should I book this page?", answer: "No, book the Jubail to Dammam Airport transfer instead. That page works the pickup time back from your flight." },
      { question: "Which car suits a family with shopping bags?", answer: "An executive sedan suits up to three people. A GMC Yukon XL seats up to seven with luggage, and a Hyundai Staria suits larger families, through our partner network, subject to availability on your date." },
    ],
  },
  "dammam-to-madinah": {
    tldr: "A private car from Dammam to Madinah is about 1,230 km by road, around 11 to 12 hours of driving west across the Kingdom, plus rest and prayer stops. The driver collects you from Dammam, Al Khobar or Dhahran and takes you to your Madinah hotel near the Prophet's Mosque, with the stops and departure time agreed with you. The car is yours alone and the fare is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~1,230 km" },
      { label: "Driving time", value: "~11–12 hours + stops" },
      { label: "Pickup", value: "Dammam · Khobar · Dhahran" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Madinah from Dammam by road?", answer: "About 1,230 km, which route planners put at around 11 to 12 hours of driving. With meal, fuel and prayer stops, plan for a full day on the road." },
      { question: "Is a private car better than flying from Dammam to Madinah?", answer: "Flying is faster for one or two people with light bags. A private car suits families, elderly relatives and heavy luggage: one car from your door to your hotel, with no airport transfers at either end and stops when you want them." },
      { question: "Can we break the trip overnight, for example in Riyadh?", answer: "Yes. Many families split a drive this long. Tell us where you want to stop when you ask for a quote and we plan the two days with you." },
      { question: "Can you take us on to Makkah after Madinah?", answer: "Yes. Ask for both legs together. Pilgrims going from Madinah to Makkah for Umrah enter Ihram at Dhul Hulaifah, and the driver can stop there." },
      { question: "Which car suits a family of seven?", answer: "A GMC Yukon XL seats up to seven with luggage, and a Hyundai Staria suits larger families, through our partner network. Tell us the number of people and bags and we confirm the car for your date." },
    ],
  },
  "jeddah-to-albaha": {
    tldr: "A private car from Jeddah to Al Baha is about 390 km by road, around 4 to 5 hours of driving up into the Sarawat mountains, plus any rest and prayer stops you want. The driver collects you anywhere in Jeddah and takes you door to door to Al Baha city, Baljurashi or Al Mandaq. The car is for your party only, and the fare is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~390 km" },
      { label: "Driving time", value: "~4–5 hours + stops" },
      { label: "Drop-off", value: "Al Baha · Baljurashi · Al Mandaq" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Al Baha from Jeddah by road?", answer: "About 390 km. Route planners give roughly 4 to 5 hours of driving, and the last part climbs into the mountains, so allow extra time for stops." },
      { question: "Can we go and come back the same day?", answer: "It is possible, but it makes a long day of 8 to 10 hours in the car. Most families stay at least one night. Tell us your plan and we quote one way, a return, or a car for several days." },
      { question: "When is the busiest time to travel to Al Baha?", answer: "Al Baha is a summer escape from the heat, so June to August and the school holidays are the busiest. Book a few weeks ahead for the widest choice of vehicles." },
      { question: "Can you drop us in Baljurashi or Al Mandaq?", answer: "Yes. Give us the exact address or hotel in the Al Baha region when you ask for a quote." },
      { question: "Which car suits a family with luggage?", answer: "A GMC Yukon XL seats up to seven with luggage, and a Hyundai Staria suits larger families, through our partner network, subject to availability on your date." },
    ],
  },
  "jeddah-to-rabigh": {
    tldr: "A private car from Jeddah to Rabigh is about 160 km north along the coast, around 1 hour 45 minutes of driving. The driver collects you anywhere in Jeddah and takes you door to door to Rabigh, or to Thuwal or King Abdullah Economic City on the way. It suits work trips with a same-day return as well as family visits. The fare for the whole car is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~160 km" },
      { label: "Driving time", value: "~1 hr 45 min" },
      { label: "Also covers", value: "Thuwal · KAEC" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Rabigh from Jeddah?", answer: "About 160 km north of Jeddah by road, around 1 hour 45 minutes of driving, depending on where in Jeddah you start and the traffic leaving the city." },
      { question: "Can I book a same-day return for work?", answer: "Yes. Tell us the time you need to be in Rabigh and when you finish. We quote the return trip, or a car and driver that waits for you." },
      { question: "Can you stop at Thuwal or King Abdullah Economic City?", answer: "Yes. Both are on the way north from Jeddah. Tell us every stop when you ask for a quote and we include it in the fare." },
      { question: "Can you pick us up from Jeddah Airport?", answer: "Yes. Send your flight number and we time the pickup from your arrival." },
      { question: "Which car should I choose?", answer: "A sedan suits one to three people. A GMC Yukon XL seats up to seven with luggage, and a Hyundai Staria suits larger families, through our partner network, subject to availability on your date." },
    ],
  },
  "jeddah-to-hail": {
    tldr: "A private car from Jeddah to Hail is about 835 km by road, around 8 hours of driving north, plus meal, fuel and prayer stops. The driver collects you anywhere in Jeddah and takes you door to door to your address in Hail. With children or elderly relatives, many people split the trip over two days. The fare for the whole car is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~835 km" },
      { label: "Driving time", value: "~8 hours + stops" },
      { label: "Pickup", value: "Anywhere in Jeddah" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Hail from Jeddah by road?", answer: "About 835 km. Route planners give roughly 8 hours of driving. With stops, plan for most of a day." },
      { question: "Can we break the trip overnight?", answer: "Yes. Tell us where you would like to stop, for example in Madinah, when you ask for a quote and we plan the two days and the fare with you." },
      { question: "Is flying quicker?", answer: "Yes, there are flights between Jeddah and Hail. A private car makes sense when you travel as a family with a lot of luggage, want to stop on the way, or need the car at both ends." },
      { question: "Can you pick us up from Jeddah Airport?", answer: "Yes. Send your flight number and we time the pickup from your arrival." },
      { question: "Which car suits a family of seven?", answer: "A GMC Yukon XL seats up to seven with luggage, and a Hyundai Staria suits larger families, through our partner network, subject to availability on your date." },
    ],
  },
  "jeddah-to-najran": {
    tldr: "A private car from Jeddah to Najran is a long drive south: route planners give roughly 850 to 900 km, around 9 to 10 hours of driving depending on the road, plus stops. The driver collects you anywhere in Jeddah and takes you door to door to your address in Najran. Many families split it over two days, for example with a night in Abha. The fare for the whole car is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~850–900 km" },
      { label: "Driving time", value: "~9–10 hours + stops" },
      { label: "Pickup", value: "Anywhere in Jeddah" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Najran from Jeddah by road?", answer: "Roughly 850 to 900 km, depending on the road the route planner picks, which is about 9 to 10 hours of driving before stops." },
      { question: "Should we do it in one day or two?", answer: "With children or elderly relatives, two days is easier. Tell us where you want to stop, for example Abha, and we plan the timing and the fare with you." },
      { question: "Is flying quicker?", answer: "Yes, there are flights between Jeddah and Najran. A private car suits families with a lot of luggage, people who want to stop on the way, or anyone who needs the car on arrival." },
      { question: "Can you pick us up from Jeddah Airport?", answer: "Yes. Send your flight number and we time the pickup from your arrival." },
      { question: "Which car suits a family with luggage?", answer: "A GMC Yukon XL seats up to seven with luggage, and a Hyundai Staria suits larger families, through our partner network, subject to availability on your date." },
    ],
  },
  "dammam-to-abha": {
    tldr: "A private car from Dammam to Abha is about 1,350 km by road. Route planners give anywhere from about 13 to 16 hours of driving, so this is a full day or two on the road, south-west to the Asir mountains. The driver collects you from Dammam, Al Khobar or Dhahran and takes you to Abha, Khamis Mushait or Al Soudah, with rest and prayer stops planned with you. The fare for the whole car is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~1,350 km" },
      { label: "Driving time", value: "~13–16 hours + stops" },
      { label: "Drop-off", value: "Abha · Khamis Mushait · Al Soudah" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Abha from Dammam by road?", answer: "About 1,350 km. Route planners give between roughly 13 and 16 hours of driving, depending on the road they choose. Add meal, fuel and prayer stops." },
      { question: "Should we do it in one day or two?", answer: "With children or elderly relatives, two days is easier. Many families stop for the night in Riyadh. Tell us your plan when you ask for a quote and the timing and fare reflect it." },
      { question: "When is the busiest time to travel to Abha?", answer: "Abha is a summer holiday destination, so June to August is the busiest time. Book a few weeks ahead for the widest choice of vehicles." },
      { question: "Can you drop us in Khamis Mushait or Al Soudah?", answer: "Yes. Give us the exact address or hotel in the Asir region when you ask for a quote." },
      { question: "Which car suits a family with a lot of luggage?", answer: "A GMC Yukon XL seats up to seven with luggage, and a Hyundai Staria suits larger families, through our partner network, subject to availability on your date." },
    ],
  },
  "dammam-to-taif": {
    tldr: "A private car from Dammam to Taif is about 1,200 km by road, around 11 to 12 hours of driving, plus rest and prayer stops. The driver collects you from Dammam, Al Khobar or Dhahran and takes you door to door to your address or hotel in Taif, Al Hada or Al Shafa. The car is for your party only, and the fare is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~1,200 km" },
      { label: "Driving time", value: "~11–12 hours + stops" },
      { label: "Drop-off", value: "Taif · Al Hada · Al Shafa" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Taif from Dammam?", answer: "About 1,200 km by road, around 11 to 12 hours of driving. With stops, plan for a full day, or split it with a night in Riyadh." },
      { question: "We are going on to Makkah for Umrah. Where is the Miqat?", answer: "Pilgrims coming from this direction enter Ihram at Qarn Al-Manazil (As-Sayl), near Taif. Tell us when you book and we plan the stop, and we can quote the Taif to Makkah leg as well." },
      { question: "Can you drop us in Al Hada or Al Shafa?", answer: "Yes. Give us the hotel, chalet or address when you ask for a quote and the driver takes you there." },
      { question: "Which car suits a family?", answer: "A GMC Yukon XL seats up to seven with luggage, and a Hyundai Staria suits larger families, through our partner network. We confirm the car for your date when we quote." },
      { question: "Can we book the return from Taif to Dammam?", answer: "Yes. Book both legs together or the return on its own. Send the dates and we quote each leg." },
    ],
  },
  "dammam-to-tabuk": {
    tldr: "A private car from Dammam to Tabuk is about 1,630 km by road, around 17 to 19 hours of driving across the Kingdom to the north-west. That is usually planned over two days with an overnight stop, agreed with you before you set off. The driver collects you from Dammam, Al Khobar or Dhahran and takes you door to door in Tabuk. The fare for the whole car is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~1,630 km" },
      { label: "Driving time", value: "~17–19 hours" },
      { label: "Usually", value: "Two days, one overnight stop" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Tabuk from Dammam by road?", answer: "About 1,630 km, which route planners put at around 17 to 19 hours of driving. It is one of the longest drives in the Kingdom." },
      { question: "Can the trip be done in one day?", answer: "We plan it over two days with an overnight stop so the drive stays safe and comfortable. Tell us where you would like to stop and we build the plan around it." },
      { question: "Is flying a better option?", answer: "For one or two people with light bags, flying is much faster. A private car makes sense when you are moving a family or a lot of luggage, or want stops along the way." },
      { question: "Which car suits a family move?", answer: "A GMC Yukon XL seats up to seven with luggage, and a Hyundai Staria suits larger families, through our partner network. Tell us the number of people and bags and we confirm the car for your date." },
      { question: "Can you carry on to Jordan from Tabuk?", answer: "Ask us. Cross-border trips need their own plan and documents, so we quote them separately once we know your dates and passports." },
    ],
  },
  "dammam-to-hafar-al-batin": {
    tldr: "A private car from Dammam to Hafar Al Batin is about 485 km by road, around 5.5 to 6 hours of driving north-west. The driver collects you from Dammam, Al Khobar or Dhahran and takes you door to door to Hafar Al Batin or King Khalid Military City, one way or with a return. The fare for the whole car is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~485 km" },
      { label: "Driving time", value: "~5.5–6 hours" },
      { label: "Booked as", value: "One way or return" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Hafar Al Batin from Dammam?", answer: "About 485 km by road, around 5.5 to 6 hours of driving, plus any rest and prayer stops you want." },
      { question: "Can you drop us at King Khalid Military City?", answer: "We drive to the address or gate you give us. Entry to a military site is arranged by your host, so give us the meeting point when you ask for a quote." },
      { question: "Can I book the return to Dammam too?", answer: "Yes. Book both legs together or the return on its own. Tell us the dates and times and we quote each leg." },
      { question: "Can you pick up from King Fahd International Airport?", answer: "Yes. Share your flight number and the driver meets you at DMM arrivals, then drives straight to Hafar Al Batin." },
      { question: "Which cars are available?", answer: "Executive sedans for one to three people, and a GMC Yukon XL or Hyundai Staria for families and groups with luggage, through our partner network. The car is confirmed for your date when we quote." },
    ],
  },
  // Added 2026-12-14. Mirrors riyadh-to-buraydah (350 km, ~3 h 10 min).
  "buraydah-to-riyadh": {
    tldr: "A private car from Buraydah to Riyadh is about 350 km and takes roughly 3 hours 10 minutes south on the highway. The driver collects you in Buraydah, Unaizah or at Prince Naif bin Abdulaziz International Airport (ELQ) and takes you to your Riyadh office, hotel, home or King Khalid International Airport. One way or a same-day return, with the fare fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~350 km" },
      { label: "Time", value: "~3 hr 10 min" },
      { label: "Pickup", value: "Buraydah · Unaizah · ELQ" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Riyadh from Buraydah and Qassim?", answer: "Buraydah, the capital of the Qassim region, is about 350 km from Riyadh, roughly 3 hours 10 minutes of driving. Unaizah is close to Buraydah, so the trip time from there is similar." },
      { question: "Can the driver wait in Riyadh and bring us back the same day?", answer: "Yes. For a meeting or an appointment in Riyadh, book a same-day return: tell us when you want to leave Qassim and roughly when you expect to head back, and we quote the whole day as one fare." },
      { question: "Do you pick up in Unaizah or at Qassim airport?", answer: "Yes. Pickups can be anywhere in Buraydah or Unaizah, or at Prince Naif bin Abdulaziz International Airport (ELQ). For the airport, send your flight number and we track the flight." },
      { question: "Can you take me to King Khalid International Airport in Riyadh?", answer: "Yes. Share your flight time and we work the Qassim pickup back from it, with a comfortable margin for a three-hour drive." },
      { question: "Can my company be invoiced for regular trips?", answer: "Yes. Corporate invoicing can be arranged through our sister company. Email the company name, the dates and the number of trips, and the quote comes back in writing." },
      { question: "How do I pay, and can I cancel?", answer: "You can pay cash to the driver or by bank transfer, and an electronic receipt is available on request. Cancellation is free up to 24 hours before pickup." },
    ],
  },
  // Added 2026-12-14. 1map: Dammam to Al Hofuf 152.9 km / 1h44 (read 2026-12-14).
  "dammam-to-alahsa": {
    tldr: "A private car from Dammam to Al Ahsa is about 155 km to Hofuf, roughly 1 hour 45 minutes by road. The driver collects you in Dammam, Al Khobar, Dhahran or at King Fahd International Airport (DMM) and takes you to your address in Hofuf or Mubarraz. The return runs the same way, and the fare is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~155 km to Hofuf" },
      { label: "Time", value: "~1 hr 45 min" },
      { label: "Pickup", value: "Dammam · Khobar · Dhahran · DMM" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Al Ahsa from Dammam?", answer: "About 155 km from Dammam to Hofuf, roughly 1 hour 45 minutes of driving. Mubarraz sits next to Hofuf, so the time is similar. From Al Khobar it is a little longer." },
      { question: "Can you meet us at Dammam airport and drive us to Al Ahsa?", answer: "Yes. Send your flight number and arrival time. We track the flight, the driver meets you at arrivals, and you go straight to Hofuf or Mubarraz." },
      { question: "Do you also drive from Al Ahsa back to Dammam or Khobar?", answer: "Yes. The same private car runs in the other direction, to your address in Dammam, Al Khobar or Dhahran, or to the airport for a flight." },
      { question: "Can we go on to Qatar from Al Ahsa?", answer: "Yes. Al Ahsa is on the road to the Salwa border crossing, so the trip can continue to Doha. Ask for the Qatar leg in the same quote." },
      { question: "How do I pay, and can I cancel?", answer: "You can pay cash to the driver or by bank transfer, and an electronic receipt is available on request. Cancellation is free up to 24 hours before pickup." },
    ],
  },
  // Added 2026-12-15. Return of riyadh-to-abha, same figures (Himmera 954 km / 7h49, Rome2Rio ~946 km).
  "abha-to-riyadh": {
    tldr: "A private car from Abha to Riyadh is about 950 km by road, roughly 8 hours of driving plus rest and prayer stops, north-east out of the Asir mountains to the capital. The driver collects you from your home or hotel in Abha, Khamis Mushait or Al Soudah and takes you to your Riyadh address or King Khalid International Airport (RUH). The car is for your party only, and the fare is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~950 km" },
      { label: "Driving", value: "~8 hrs + stops" },
      { label: "Pickup", value: "Abha · Khamis Mushait · Al Soudah" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Abha from Riyadh by car?", answer: "About 950 km, which is roughly 8 hours of driving. With rest, prayer and meal stops, most families spend a full day on the road." },
      { question: "Is a private car better than flying from Abha to Riyadh?", answer: "The flight is quicker in the air. A private car makes more sense when you are five or more people, have a lot of luggage, are travelling with older relatives or small children, or want to stop where you like. It also runs door to door, with no trips to and from the airport." },
      { question: "Can you collect us from Khamis Mushait or Al Soudah?", answer: "Yes. Khamis Mushait is next to Abha and Al Soudah is in the mountains above the city. Send the address or hotel name when you ask for a quote." },
      { question: "Do you have a car for seven people with luggage?", answer: "Yes. A GMC Yukon XL takes up to seven people with luggage, and a Hyundai Staria suits larger families, through our partner network. Tell us how many people and bags, and we confirm the right car for your date." },
      { question: "Can you drop us at Riyadh airport for a flight?", answer: "Yes. The drop-off can be King Khalid International Airport (RUH). Share your flight time and we plan the Abha pickup back from it, with a wide margin for a drive of about 8 hours." },
      { question: "How do I pay, and can I cancel?", answer: "You can pay cash to the driver or by bank transfer, and an electronic receipt is available on request. Cancellation is free up to 24 hours before pickup." },
    ],
  },
  // Added 2026-12-15. Himmera 1,311 km / 11h21; Rome2Rio ~1,355 km / 12h53 (read 2026-12-15).
  "riyadh-to-tabuk": {
    tldr: "A private car from Riyadh to Tabuk is about 1,300 to 1,350 km by road, roughly 11 to 13 hours of driving before stops, north-west across the Kingdom. Most travellers either start very early or break the trip overnight on the way. The driver collects you in Riyadh and takes you to your address in Tabuk, and the fare is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~1,300–1,350 km" },
      { label: "Driving", value: "~11–13 hrs + stops" },
      { label: "Overnight stop", value: "On request" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Tabuk from Riyadh by road?", answer: "About 1,300 to 1,350 km depending on the route, which is roughly 11 to 13 hours of driving before rest and prayer stops." },
      { question: "Can we split the drive into two days?", answer: "Yes. On a trip this long, many families prefer an overnight stop on the way. Tell us when you ask for a quote and we price the trip with the stop included." },
      { question: "Is a private car worth it instead of flying to Tabuk?", answer: "Flying is faster. A private car suits you better when you are moving a family with a lot of luggage, need a car at each end, or want to stop along the way. It also runs door to door." },
      { question: "Do you have a car for seven people with luggage?", answer: "Yes. A GMC Yukon XL takes up to seven people with luggage, and a Hyundai Staria suits larger families, through our partner network. Tell us how many people and bags, and we confirm the right car for your date." },
      { question: "Do you drive from Tabuk back to Riyadh too?", answer: "Yes. The same private car runs in the other direction. Send your Tabuk pickup and your Riyadh address or flight time." },
      { question: "How do I pay, and can I cancel?", answer: "You can pay cash to the driver or by bank transfer, and an electronic receipt is available on request. Cancellation is free up to 24 hours before pickup." },
    ],
  },
  // Added 2026-12-15. Roads General Authority via Sabq: fastest route Riyadh–Al Rein–Bisha–Abha–Al Darb–Jazan 1,107 km / ~11h35.
  "riyadh-to-jazan": {
    tldr: "A private car from Riyadh to Jazan is about 1,110 km on the fastest road through Bisha and Abha, roughly 11.5 hours of driving before stops. Many families break the trip overnight in Abha. The driver collects you in Riyadh and takes you to your address in Jazan, and the fare is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~1,110 km" },
      { label: "Driving", value: "~11.5 hrs + stops" },
      { label: "Route", value: "Bisha · Abha · Al Darb" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Jazan from Riyadh by car?", answer: "About 1,110 km on the fastest road through Bisha, Abha and Al Darb, which the Roads General Authority puts at about 11 hours 35 minutes of driving. Other routes through Wadi Al Dawasir are longer." },
      { question: "Can we stop overnight in Abha?", answer: "Yes. Abha sits on the way, about two thirds of the trip. Ask for the overnight stop when you request a quote and we price it in." },
      { question: "Do you also drive from Jazan to Riyadh?", answer: "Yes. The same private car runs north from your Jazan address to your home, hotel or King Khalid International Airport in Riyadh." },
      { question: "Do you have a car for seven people with luggage?", answer: "Yes. A GMC Yukon XL takes up to seven people with luggage, and a Hyundai Staria suits larger families, through our partner network. Tell us how many people and bags, and we confirm the right car for your date." },
      { question: "Can you continue from Jazan to other places in the south?", answer: "Yes. Tell us the full plan, for example Jazan then Abha, and we quote the whole trip in one go." },
      { question: "How do I pay, and can I cancel?", answer: "You can pay cash to the driver or by bank transfer, and an electronic receipt is available on request. Cancellation is free up to 24 hours before pickup." },
    ],
  },
  // Added 2026-12-15. Rome2Rio Jeddah→Tabuk 974 km / 12h51 and Tabuk→Jeddah 976 km / 12h52 (read 2026-12-15).
  "jeddah-to-tabuk": {
    tldr: "A private car from Jeddah to Tabuk is about 975 km by road, roughly 13 hours of travel, north up the west of the Kingdom. It is a long single day, so many travellers break it overnight on the way. The driver collects you from your Jeddah address or King Abdulaziz International Airport (JED) and takes you to your address in Tabuk, and the fare is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~975 km" },
      { label: "Travel time", value: "~13 hrs" },
      { label: "Pickup", value: "Jeddah · JED airport" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Tabuk from Jeddah by road?", answer: "About 975 km. Route planners put the drive at about 13 hours, so plan for a full day with rest and prayer stops, or an overnight break." },
      { question: "Can you pick us up at Jeddah airport?", answer: "Yes. Send your flight number and arrival time. We track the flight and the driver meets you at arrivals before the drive north." },
      { question: "Can we stop in Madinah on the way?", answer: "Yes. Tell us where you want to stop and for how long, and we quote the whole trip with the stop included." },
      { question: "Do you have a car for seven people with luggage?", answer: "Yes. A GMC Yukon XL takes up to seven people with luggage, and a Hyundai Staria suits larger families, through our partner network. Tell us how many people and bags, and we confirm the right car for your date." },
      { question: "Do you drive from Tabuk to Jeddah as well?", answer: "Yes. The same private car runs south from your Tabuk address to your Jeddah address or to JED for a flight." },
      { question: "How do I pay, and can I cancel?", answer: "You can pay cash to the driver or by bank transfer, and an electronic receipt is available on request. Cancellation is free up to 24 hours before pickup." },
    ],
  },
  // Added 2026-12-15. Return of riyadh-to-hail, same figures (600 km / 330 min).
  "hail-to-riyadh": {
    tldr: "A private car from Hail to Riyadh is about 600 km, roughly 5.5 hours of driving south on the highway through Qassim. The driver collects you from your home or hotel in Hail and takes you to your Riyadh address or King Khalid International Airport (RUH). The car is for your party only, and the fare is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~600 km" },
      { label: "Driving", value: "~5.5 hrs" },
      { label: "Drop-off", value: "Riyadh · RUH airport" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Hail from Riyadh by road?", answer: "About 600 km, which is roughly 5.5 hours of driving before rest and prayer stops." },
      { question: "Can you take us straight to Riyadh airport?", answer: "Yes. Share your flight time and we plan the Hail pickup back from it, with a margin for a drive of more than five hours." },
      { question: "Can we stop in Buraydah on the way?", answer: "Yes. Buraydah in Qassim is on the way. Tell us where and for how long, and we include the stop in the quote." },
      { question: "Do you also drive from Riyadh to Hail?", answer: "Yes. The same private car runs north from your Riyadh address or RUH arrivals to your address in Hail." },
      { question: "How do I pay, and can I cancel?", answer: "You can pay cash to the driver or by bank transfer, and an electronic receipt is available on request. Cancellation is free up to 24 hours before pickup." },
    ],
  },
  // Added 2026-12-15. Return of riyadh-to-alahsa, same figures (330 km / 180 min).
  "alahsa-to-riyadh": {
    tldr: "A private car from Al Ahsa to Riyadh is about 330 km, roughly 3 hours of driving west to the capital. The driver collects you from your address in Hofuf or Mubarraz and takes you to your Riyadh home, office, hotel or King Khalid International Airport (RUH), one way or as a same-day return. The fare is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~330 km" },
      { label: "Driving", value: "~3 hrs" },
      { label: "Pickup", value: "Hofuf · Mubarraz" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Al Ahsa from Riyadh by road?", answer: "About 330 km from Hofuf to Riyadh, which is roughly 3 hours of driving. Mubarraz sits next to Hofuf, so the time is similar." },
      { question: "Can the driver wait and bring us back the same day?", answer: "Yes. Book a same-day return: tell us when you leave Al Ahsa and roughly when you want to head back, and we price the full day as one fare." },
      { question: "Can you drop us at Riyadh airport?", answer: "Yes. Share your flight time and we plan the pickup in Al Ahsa back from it, with a comfortable margin for a three-hour drive." },
      { question: "Can my company be invoiced for regular trips?", answer: "Yes. Corporate invoicing can be arranged through our sister company. Email the company name, the dates and the number of trips, and the quote comes back in writing." },
      { question: "How do I pay, and can I cancel?", answer: "You can pay cash to the driver or by bank transfer, and an electronic receipt is available on request. Cancellation is free up to 24 hours before pickup." },
    ],
  },
  // Added 2026-12-15. Return of jeddah-to-taif, same figures (170 km / 120 min).
  "taif-to-jeddah": {
    tldr: "A private car from Taif to Jeddah is about 170 km, roughly 2 hours down the Al Hada mountain road. The driver collects you from your home or hotel in Taif, Al Hada or Al Shafa and takes you to your Jeddah address or King Abdulaziz International Airport (JED). The fare is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~170 km" },
      { label: "Time", value: "~2 hrs" },
      { label: "Drop-off", value: "Jeddah · JED airport" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Jeddah from Taif by road?", answer: "About 170 km, roughly 2 hours down the Al Hada mountain road. Traffic in Jeddah can add time at busy hours." },
      { question: "Can you take me to Jeddah airport for a flight?", answer: "Yes. Share your flight time and we plan the Taif pickup back from it, with a margin for the mountain road and city traffic." },
      { question: "Can we stop in Makkah on the way?", answer: "Yes. Makkah lies between Taif and Jeddah. Tell us how long you need there and we include the stop in the quote." },
      { question: "Do you also drive from Jeddah to Taif?", answer: "Yes. The same private car runs up the mountain from your Jeddah address or JED arrivals to Taif." },
      { question: "How do I pay, and can I cancel?", answer: "You can pay cash to the driver or by bank transfer, and an electronic receipt is available on request. Cancellation is free up to 24 hours before pickup." },
    ],
  },
  // Added 2026-12-15. Return of madinah-to-tabuk, same figures (620 km / 340 min).
  "tabuk-to-madinah": {
    tldr: "A private car from Tabuk to Madinah is about 620 km, roughly 5.5 hours of driving south. The driver collects you from your home or hotel in Tabuk and takes you to your Madinah hotel or Prince Mohammad bin Abdulaziz Airport (MED), with rest and prayer stops on the way. The fare is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~620 km" },
      { label: "Driving", value: "~5.5 hrs" },
      { label: "Drop-off", value: "Madinah hotel · MED" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Madinah from Tabuk by road?", answer: "About 620 km, which is roughly 5.5 hours of driving before rest and prayer stops." },
      { question: "Can you drop us at our hotel near the Prophet's Mosque?", answer: "Yes. Send the hotel name and the driver takes you to the closest point the roads allow." },
      { question: "Can we continue from Madinah to Makkah?", answer: "Yes. Many families go on to Makkah for Umrah. Ask for both legs in one quote." },
      { question: "Do you have a car for seven people with luggage?", answer: "Yes. A GMC Yukon XL takes up to seven people with luggage, and a Hyundai Staria suits larger families, through our partner network. Tell us how many people and bags, and we confirm the right car for your date." },
      { question: "How do I pay, and can I cancel?", answer: "You can pay cash to the driver or by bank transfer, and an electronic receipt is available on request. Cancellation is free up to 24 hours before pickup." },
    ],
  },
  // Added 2026-12-15. Rome2Rio Riyadh→Yanbu ~1,061 km / 9h14 (read 2026-12-15); fits riyadh-to-madinah 840 + madinah-to-yanbu 240.
  "riyadh-to-yanbu": {
    tldr: "A private car from Riyadh to Yanbu is about 1,060 km, roughly 9 to 10 hours of driving before stops, through Qassim and past Madinah to the Red Sea coast. The driver collects you in Riyadh and takes you to your address in Yanbu city or Yanbu Industrial City. The fare is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~1,060 km" },
      { label: "Driving", value: "~9–10 hrs + stops" },
      { label: "Via", value: "Madinah" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Yanbu from Riyadh by road?", answer: "About 1,060 km, which route planners put at a little over 9 hours of driving before rest and prayer stops." },
      { question: "Can we stop in Madinah on the way?", answer: "Yes. Madinah is on the way, about 240 km before Yanbu. Tell us how long you want there and we include the stop in the quote." },
      { question: "Can you take us to Yanbu Industrial City?", answer: "Yes. Give the company or site name when you ask for a quote, and we agree the drop-off point in advance. Site access is arranged by your host." },
      { question: "Do you also drive from Yanbu to Riyadh?", answer: "Yes. The same private car runs in the other direction to your Riyadh address or King Khalid International Airport." },
      { question: "How do I pay, and can I cancel?", answer: "You can pay cash to the driver or by bank transfer, and an electronic receipt is available on request. Cancellation is free up to 24 hours before pickup." },
    ],
  },
  // Added 2026-12-15. khaleejcalculators ~950 km via Al Kharj and Wadi Al Dawasir; distancebetween2 976 km (read 2026-12-15).
  "riyadh-to-najran": {
    tldr: "A private car from Riyadh to Najran is about 950 to 980 km, roughly 9 to 10 hours of driving south through Al Kharj and Wadi Al Dawasir. The driver collects you in Riyadh and takes you to your address in Najran, with rest and prayer stops on the way. The fare is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~950–980 km" },
      { label: "Driving", value: "~9–10 hrs + stops" },
      { label: "Via", value: "Al Kharj · Wadi Al Dawasir" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Najran from Riyadh by road?", answer: "About 950 to 980 km through Al Kharj and Wadi Al Dawasir, which is roughly 9 to 10 hours of driving before stops." },
      { question: "Can we go on from Najran to Abha?", answer: "Yes. Najran to Abha is about 250 km. Ask for both legs in one quote." },
      { question: "Do you also drive from Najran to Riyadh?", answer: "Yes. The same private car runs north to your Riyadh address or King Khalid International Airport." },
      { question: "Do you have a car for seven people with luggage?", answer: "Yes. A GMC Yukon XL takes up to seven people with luggage, and a Hyundai Staria suits larger families, through our partner network. Tell us how many people and bags, and we confirm the right car for your date." },
      { question: "How do I pay, and can I cancel?", answer: "You can pay cash to the driver or by bank transfer, and an electronic receipt is available on request. Cancellation is free up to 24 hours before pickup." },
    ],
  },
  // Added 2026-12-15. Himmera Mecca–Abha 631 km / 6h56; Rome2Rio ~608 km / 8h16 (read 2026-12-15).
  "makkah-to-abha": {
    tldr: "A private car from Makkah to Abha is about 610 to 630 km, roughly 7 to 8 hours of travel south into the Asir mountains. The driver collects you from your Makkah hotel and takes you to Abha, Khamis Mushait or Al Soudah, with rest and prayer stops on the way. The fare is fixed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~610–630 km" },
      { label: "Travel time", value: "~7–8 hrs" },
      { label: "Drop-off", value: "Abha · Khamis Mushait · Al Soudah" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Abha from Makkah by road?", answer: "About 610 to 630 km depending on the road, which route planners put at roughly 7 to 8 hours of travel." },
      { question: "Can you collect us from our hotel near the Haram?", answer: "Yes. Send the hotel name and the driver meets you at the closest point the roads allow." },
      { question: "Can we stop in Taif or Al Baha on the way?", answer: "Yes. Tell us where and for how long, and we quote the trip with the stop included." },
      { question: "Do you have a car for seven people with luggage?", answer: "Yes. A GMC Yukon XL takes up to seven people with luggage, and a Hyundai Staria suits larger families, through our partner network. Tell us how many people and bags, and we confirm the right car for your date." },
      { question: "How do I pay, and can I cancel?", answer: "You can pay cash to the driver or by bank transfer, and an electronic receipt is available on request. Cancellation is free up to 24 hours before pickup." },
    ],
  },
  "jubail-to-riyadh": {
    tldr: "A private car from Jubail to Riyadh is about 450 to 475 km by road, roughly 4 to 4.5 hours, down the coast towards Dammam and then west on Highway 40. The driver collects you from your camp, hotel or site gate in Jubail and takes you to your Riyadh office, hotel or King Khalid International Airport (RUH). The car is for your party only, and the fare is fixed and confirmed on WhatsApp before you book. The same trip runs from Riyadh to Jubail.",
    tldrFacts: [
      { label: "Distance", value: "~450–475 km" },
      { label: "Time", value: "~4–4.5 hours" },
      { label: "Pickup", value: "Camp · hotel · site gate" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Jubail from Riyadh by road?", answer: "About 450 to 475 km, which is roughly 4 to 4.5 hours of driving. The exact figure depends on where in Jubail you start (Jubail City, Industrial City I or II) and where in Riyadh you are going." },
      { question: "How much is a taxi from Jubail to Riyadh?", answer: "The fare depends on the vehicle and your exact pickup and drop-off points. Send them on WhatsApp with the date and passenger count, and we confirm one fixed fare for the whole car before you book. There is no meter and no surge." },
      { question: "Can you collect me from a camp or a plant gate in Jubail Industrial City?", answer: "Yes. Give us the company and site name when you ask for a quote, and we agree the pickup point with you in advance. Access to a site is arranged by your host, so the driver meets you at the gate or the point your host gives." },
      { question: "Can the driver take me straight to Riyadh airport for a flight?", answer: "Yes. The drop-off can be King Khalid International Airport (RUH). Share your flight time and we work the Jubail pickup back from it, with a margin for a drive of more than four hours." },
      { question: "Do you also run Riyadh to Jubail?", answer: "Yes. The same private car runs in the other direction, from your Riyadh address or RUH arrivals to your hotel, camp or site in Jubail. Ask for a quote with the Riyadh pickup and the Jubail address." },
      { question: "Which vehicle suits tools, samples or extra luggage?", answer: "An executive sedan suits one to three people with normal bags. A full-size SUV or a van suits a small crew, more luggage or equipment cases. Tell us what you are carrying and we confirm the right category." },
      { question: "How do I pay, and can I cancel?", answer: "You can pay cash to the driver or by bank transfer, and an electronic receipt is available on request. Cancellation is free up to 24 hours before pickup." },
    ],
  },
  // Added 2026-11-16. Distance/time mirror riyadh-to-dammam in lib/data/routes.ts.
  // Business facts (cancellation, payment, languages, invoicing wording) are
  // from seo/facts.md / CLAUDE.md sections 14 and 17 only.
  // Added 2026-11-16. Distance/time = riyadh-to-dammam + riyadh-to-makkah in lib/data/routes.ts.
  // Miqat wording follows lib/data/guides.ts ("meeqat-locations": Qarn Al-Manazil / As-Sayl for pilgrims
  // from Najd). No price, no vehicle models, no unverified claims.
  "dammam-to-makkah": {
    tldr: "A private car from Dammam to Makkah is about 1,280 km and takes roughly 12 hours of driving, plus prayer and rest stops, via Riyadh. The driver collects you from Dammam, Al Khobar or Dhahran and takes you to your Makkah hotel, with the fare confirmed on WhatsApp before you book. Umrah pilgrims travelling from the Riyadh direction enter Ihram at Qarn Al-Manazil (As-Sayl), and we plan that stop with you.",
    tldrFacts: [
      { label: "Distance", value: "~1,280 km via Riyadh" },
      { label: "Driving time", value: "~12 hours + stops" },
      { label: "Pickup", value: "Dammam · Khobar · Dhahran" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Dammam from Makkah by road?", answer: "About 1,280 km via Riyadh, roughly 12 hours of driving before prayer, fuel and rest stops. Plan for a full day, or break the journey overnight if you are travelling with elderly relatives or young children." },
      { question: "How much is a taxi from Dammam to Makkah?", answer: "The fare depends on the vehicle category, the date and your exact pickup and Makkah hotel. Send them on WhatsApp with your passenger and luggage count and we confirm one fixed fare before you book. There is no meter and no surge." },
      { question: "Should I drive, fly or take a private car from Dammam to Makkah?", answer: "For one or two travellers with light luggage, flying from Dammam to Jeddah and taking a car for the last 80 km to Makkah saves the most time. A private car all the way suits families, groups, heavy luggage and anyone who wants to stop for prayer on their own schedule, door to door." },
      { question: "Which Miqat will we pass on the way from Dammam to Makkah?", answer: "Pilgrims travelling from the Riyadh and Najd direction enter Ihram at Qarn Al-Manazil, also called As-Sayl. If you are going for Umrah, tell us when you book and we plan the stop so you can change and make your intention before continuing. Our Miqat guide explains each location." },
      { question: "Can you collect from Al Khobar, Dhahran or Jubail instead of Dammam?", answer: "Yes. Dammam, Al Khobar and Dhahran are served as one area, and Jubail pickups can be arranged. Give us the pickup address and we confirm the fare for that point." },
      { question: "Can we break the journey with an overnight stop?", answer: "Yes. Many families stop for the night partway, for example in Riyadh. Tell us your plan when you book so the quote and the timing reflect it." },
      { question: "Do you also run the trip from Makkah back to Dammam?", answer: "Yes. We arrange Makkah to Dammam as well, one way or as part of a return trip. Send your Makkah hotel, travel date and passenger count on WhatsApp and we confirm the fare before booking." },
      { question: "How do I pay, and can I cancel?", answer: "You can pay cash to the driver or by bank transfer, and an electronic receipt is available on request. Cancellation is free up to 24 hours before pickup." },
    ],
  },
  "dammam-to-riyadh": {
    tldr: "A private car from Dammam to Riyadh covers about 410 km and takes around 4 hours on Highway 40. The driver collects you from your address in Dammam, Al Khobar or Dhahran and takes you to your Riyadh hotel, office or King Khalid International Airport (RUH). The car is for your party only, and the fare is confirmed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~410 km" },
      { label: "Time", value: "~4 hours" },
      { label: "Pickup", value: "Dammam · Khobar · Dhahran" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How long does a taxi from Dammam to Riyadh take?", answer: "About 4 hours for roughly 410 km on Highway 40. Your pickup district in the Eastern Province and your drop-off district in Riyadh change the total, so allow extra time if you have a meeting or a flight." },
      { question: "How much is a taxi from Dammam to Riyadh?", answer: "The fare depends on the vehicle category and your exact pickup and drop-off points. Send them on WhatsApp with your date and passenger count, and we confirm one fixed fare before you book. There is no meter and no surge." },
      { question: "Can you pick me up from Al Khobar, Dhahran or Jubail?", answer: "Yes. Dammam, Al Khobar and Dhahran are served as one area, and Jubail pickups can be arranged too. Tell us the pickup city and address when you ask for a quote so the fare reflects it." },
      { question: "Can the driver take me straight to Riyadh airport?", answer: "Yes. The drop-off can be King Khalid International Airport (RUH). Share your flight time and we plan the pickup in Dammam back from it, with a margin for the long drive." },
      { question: "Should I take the train or a private car from Dammam to Riyadh?", answer: "The train runs station to station, so it suits a solo traveller with light luggage whose start and end points are near the stations. A private car goes door to door on your own schedule, which suits families, groups, heavy luggage and anyone going on to a meeting or the airport." },
      { question: "Can I book a same-day return from Dammam to Riyadh and back?", answer: "Yes. Tell us your meeting times in Riyadh and we arrange the outbound and return together, or keep the car with you in Riyadh by the hour between the two legs." },
      { question: "How do I pay, and can I cancel?", answer: "You can pay cash to the driver or by bank transfer, and an electronic receipt is available on request. Cancellation is free up to 24 hours before pickup." },
      { question: "Do the drivers speak English?", answer: "Drivers arranged through our partner network speak English or Arabic. If you need a specific language, say so when you book." },
    ],
  },
  "alkhobar-to-riyadh": {
    tldr: "A private car from Al Khobar to Riyadh is about 400 km and takes roughly 3 hours 40 minutes on Highway 40. The driver collects you from your Khobar hotel, home or compound and drives you to your address in Riyadh or to King Khalid International Airport (RUH). The fare is fixed and confirmed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~400 km" },
      { label: "Time", value: "~3 hr 40 min" },
      { label: "Service", value: "Private, door to door" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "How far is Al Khobar from Riyadh by road?", answer: "About 400 km — roughly a 3 hour 40 minute drive on Highway 40. The exact time depends on your pickup point in Khobar and where in Riyadh you are going." },
      { question: "How much is a taxi from Al Khobar to Riyadh?", answer: "We confirm one fixed fare on WhatsApp before you book, based on the vehicle category and your pickup and drop-off points. There is no meter and no surge." },
      { question: "I am arriving from Bahrain. Can the same car take me on to Riyadh?", answer: "Yes. If you are crossing the King Fahd Causeway, a single car can be arranged from Bahrain all the way to Riyadh — see our Bahrain to Riyadh route. If you are already in Al Khobar, the driver collects you there." },
      { question: "Can you collect from Dhahran or Dammam instead of Khobar?", answer: "Yes. Al Khobar, Dhahran and Dammam are served as one area. Give us the pickup address and we confirm the fare for that point." },
      { question: "Which vehicle should I choose for Al Khobar to Riyadh?", answer: "An executive sedan suits one to three travellers. A full-size SUV suits a family or a small team with luggage, and a van suits larger groups. Tell us the passenger and bag count and we confirm the right category." },
      { question: "How do I pay, and what is the cancellation policy?", answer: "Pay cash to the driver or by bank transfer. An electronic receipt is available on request, and cancellation is free up to 24 hours before pickup." },
    ],
  },
  "riyadh-to-alula": {
    // Strengthened 2026-10-02 (replaces the proposed blog article "Riyadh to
    // AlUla", which would have collided with this page + /distance/riyadh-to-alula).
    tldr: "Riyadh to AlUla is about 1,050 km by road — roughly 10 hours of driving, so it is a full day. A private car with a driver is door to door at a fixed fare confirmed on WhatsApp before booking, with rest and prayer stops. Many travellers fly to AlUla (ULH) instead and book a car on arrival; the road suits families, groups, luggage and travellers who want to stop on the way.",
    tldrFacts: [
      { label: "Distance", value: "~1,050 km" },
      { label: "Drive", value: "~10 hours" },
      { label: "Alternative", value: "Fly to ULH + transfer" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How long is the drive from Riyadh to AlUla?", answer: "Riyadh to AlUla is about 1,050 km — roughly 10 hours of driving, plus rest and prayer stops. Plan for a full day." },
      { question: "How much is a private car from Riyadh to AlUla?", answer: "The fare is fixed and confirmed on WhatsApp before booking, based on the vehicle and any stops. A full-size SUV is the usual choice for comfort on a drive this long." },
      { question: "Is it better to fly or drive to AlUla?", answer: "For one or two people, flying to AlUla International Airport (ULH) is faster — then a ~30 km transfer to the resort area. Driving makes sense for families and groups with luggage, people who prefer not to fly, or trips with stops on the way." },
      { question: "Can we break the journey?", answer: "Yes. Some travellers stop overnight on the way, or route via Madinah (Madinah to AlUla is about 330 km). Tell us your plan when you book so the quote reflects it." },
      { question: "Can we keep the car in AlUla?", answer: "AlUla's sites are spread across the valley, so many visitors book a driver for their sightseeing days as well. Ask for both together." },
      { question: "When is the best time to drive to AlUla?", answer: "The main season is October to March. In summer, early starts avoid the hottest part of the day." },
    ],
  },

  // Added 2026-10-31. Distance/time: OSRM 2026-10-31, Riyadh centre -> ELQ (~375 km,
  // ~3 h 36 min); real figure varies by pickup point, traffic and road conditions.
  "riyadh-to-al-qassim-airport": {
    tldr: "A private transfer from Riyadh to Al Qassim Airport — officially Prince Naif bin Abdulaziz International Airport, code ELQ — is roughly 375 km by road, about 3.5 hours depending on your pickup point and traffic. The vehicle is arranged for your own party, not shared, and the fare is confirmed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~375 km by road" },
      { label: "Drive time", value: "~3.5 hr (varies)" },
      { label: "Airport", value: "ELQ · ICAO OEGS" },
      { label: "Fare", value: "Agreed before booking" },
    ],
    faqs: [
      { question: "Can I book a private taxi from Riyadh to Al Qassim Airport?", answer: "Yes. Send your Riyadh pickup address, date, passengers and luggage on WhatsApp. We check partner availability and confirm one fare for the whole vehicle before you book." },
      { question: "What is the airport code for Al Qassim Airport?", answer: "The IATA code is ELQ and the ICAO code is OEGS. Some booking sites list it as Gassim, Qassim or Buraidah airport." },
      { question: "What is the official name of Al Qassim Airport?", answer: "Prince Naif bin Abdulaziz International Airport. It serves Buraydah and the wider Al Qassim Province." },
      { question: "How long does it take to travel from Riyadh to ELQ Airport?", answer: "Roughly 3.5 hours over about 375 km from central Riyadh. The exact time depends on your pickup district, traffic and road conditions, so allow a margin before a flight." },
      { question: "How much does a private transfer from Riyadh to Al Qassim Airport cost?", answer: "The fare depends on the vehicle category, date and availability. We confirm one fare on WhatsApp before you book, with no meter and no surge." },
      { question: "Can I book a GMC or SUV?", answer: "Yes, subject to availability. A full-size SUV such as a GMC suits families and extra luggage; tell us the party size and we confirm the right vehicle." },
      { question: "Can I book a sedan for one or two passengers?", answer: "Yes. A sedan suits one or two travellers with moderate luggage. Add your luggage count so we confirm the vehicle fits." },
      { question: "Can I travel with family and luggage?", answer: "Yes. Give us the number of passengers and large cases and we recommend an SUV or larger vehicle so everyone and all bags travel together." },
      { question: "Can I arrange an airport drop-off?", answer: "Yes. Tell us your flight time and Riyadh pickup address and we work the pickup back from it, leaving a margin for the long road journey." },
      { question: "Can I book a return transfer from Al Qassim Airport to Riyadh?", answer: "Yes. Pickups at ELQ must be arranged in advance, not assumed. Share your flight number and destination and we confirm the pickup details before you travel." },
      { question: "Can I reserve a vehicle in advance?", answer: "Yes, and advance booking is recommended for a journey this long. Send your date and time and we check availability." },
      { question: "Are these private transfers rather than shared taxis?", answer: "Yes. The vehicle is arranged for your own party and is not shared with other passengers." },
      { question: "Can I request pickup from a hotel or home in Riyadh?", answer: "Yes. Send the hotel or address and we confirm coverage for that pickup point with our partner network." },
    ],
  },
  "riyadh-to-buraydah": {
    tldr: "A taxi from Riyadh to Buraydah, the Qassim capital, is about 350 km and takes roughly 3 hours 10 minutes. The fare is fixed, confirmed on WhatsApp door-to-door, with rest stops on request.",
    tldrFacts: [
      { label: "Distance", value: "~350 km" },
      { label: "Time", value: "~3 hr 10 min" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Riyadh from Buraydah?", answer: "Riyadh to Buraydah, the capital of the Qassim region, is about 350 km — roughly a 3 hour 10 minute drive north." },
      { question: "How much is a taxi from Riyadh to Buraydah?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, confirmed before booking, with SUVs and vans available for families." },
      { question: "Do you cover the Qassim region?", answer: "Yes. We serve Buraydah, Unaizah, and the wider Qassim region with intercity transfers from Riyadh, quoted on WhatsApp, 24/7." },
    ],
  },
  "riyadh-to-jeddah": {
    tldr: "A taxi from Riyadh to Jeddah is about 950 km and takes roughly 9 hours across the Kingdom. The fare is fixed, confirmed on WhatsApp door-to-door, with rest and prayer stops included on the long-distance journey.",
    tldrFacts: [
      { label: "Distance", value: "~950 km" },
      { label: "Time", value: "~9 hours" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How long is the drive from Riyadh to Jeddah?", answer: "Riyadh to Jeddah is about 950 km — roughly a 9-hour drive on Highway 40, with rest and prayer stops along the way." },
      { question: "How much is a taxi from Riyadh to Jeddah?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, with SUVs and vans for families and luggage. The price is confirmed before booking, with no surge." },
      { question: "Is a long-distance car better than flying?", answer: "Flying is faster, but a private car is door-to-door with no airport check-in. For groups with luggage it can be convenient and comfortable with rest stops." },
    ],
  },
  "riyadh-to-makkah": {
    tldr: "A taxi from Riyadh to Makkah is about 870 km and takes roughly 8 hours. The fare is fixed, confirmed on WhatsApp door-to-door, with prayer and rest stops and a Miqat stop for Ihram on request.",
    tldrFacts: [
      { label: "Distance", value: "~870 km" },
      { label: "Time", value: "~8 hours" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How long is the drive from Riyadh to Makkah?", answer: "Riyadh to Makkah is about 870 km — roughly an 8-hour drive. We include prayer and rest stops, and a Miqat stop for Ihram if you are performing Umrah." },
      { question: "How much is a taxi from Riyadh to Makkah?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, confirmed before booking, with SUVs and vans for families and luggage." },
      { question: "Can the driver stop at the Miqat for Ihram?", answer: "Yes. Tell us in advance and the driver will stop at the relevant Miqat (Qarn Al-Manazil for those coming from Najd) so you can enter Ihram." },
    ],
  },
  "riyadh-to-madinah": {
    tldr: "A taxi from Riyadh to Madinah is about 840 km and takes roughly 7.5 hours. The fare is fixed, confirmed on WhatsApp door-to-door to your Madinah hotel, with prayer and rest stops included.",
    tldrFacts: [
      { label: "Distance", value: "~840 km" },
      { label: "Time", value: "~7.5 hours" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How long is the drive from Riyadh to Madinah?", answer: "Riyadh to Madinah is about 840 km — roughly a 7.5-hour drive, with prayer and rest stops along the way." },
      { question: "How much is a taxi from Riyadh to Madinah?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, confirmed before booking, with SUVs and vans for families and luggage." },
      { question: "Can you drop me at my hotel near Masjid an-Nabawi?", answer: "Yes. We provide door-to-door transfer to your Central Area (Markazia) hotel, handling any prayer-time road restrictions near the Haram." },
    ],
  },
  "riyadh-to-alahsa": {
    tldr: "A taxi from Riyadh to Al Ahsa, the world's largest oasis, is about 330 km and takes roughly 3 hours. The fare is fixed, confirmed on WhatsApp door-to-door, ideal for visiting the UNESCO-listed palm groves and heritage sites.",
    tldrFacts: [
      { label: "Distance", value: "~330 km" },
      { label: "Time", value: "~3 hours" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Riyadh from Al Ahsa?", answer: "Riyadh to Al Ahsa (Hofuf) is about 330 km — roughly a 3-hour drive east towards the Eastern Province oasis." },
      { question: "How much is a taxi from Riyadh to Al Ahsa?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, confirmed before booking, with SUVs and vans available for families and groups." },
      { question: "Is Al Ahsa worth visiting?", answer: "Yes. Al Ahsa is a UNESCO World Heritage oasis with vast palm groves, springs, and heritage sites. A full-day car lets you explore the highlights comfortably." },
    ],
  },
  "riyadh-to-taif": {
    tldr: "A private car from Riyadh to Taif is about 785 km on Highway 40 — roughly 7 hours 50 minutes of driving, longer with rest and prayer stops. It is door to door, one fixed fare for the whole car agreed on WhatsApp before booking, and popular with families heading to Taif's cooler mountain climate in summer.",
    tldrFacts: [
      { label: "Distance", value: "~785 km" },
      { label: "Driving time", value: "~7 hr 50 min" },
      { label: "Road", value: "Highway 40" },
      { label: "Fare", value: "Agreed on WhatsApp" },
    ],
    faqs: [
      { question: "How far is Taif from Riyadh by road?", answer: "About 785 km, mostly on Highway 40 heading west — roughly 7 hours 50 minutes of driving before stops." },
      { question: "Is it better to drive or fly from Riyadh to Taif?", answer: "Flying is faster in the air, but involves airport transfers at both ends and per-person tickets. A private car is door to door with one fare for the whole family and all the luggage — the usual choice for groups and summer stays." },
      { question: "Can we stop on the way to Taif?", answer: "Yes. Tell the driver when you want to stop for prayer, food or rest — Al Quway'iyah is a common first stop out of Riyadh." },
      { question: "Can the trip continue to Makkah or Jeddah?", answer: "Yes. Taif is about 90 km from Makkah; you can book Riyadh to Taif and continue later, or plan a multi-stop trip — tell us the itinerary for a quote." },
      { question: "How much is a car from Riyadh to Taif?", answer: "It depends on the vehicle and the date. Send your pickup address, date and passengers and we agree one fixed fare before booking — no meter, no surge." },
    ],
  },
  "riyadh-to-hail": {
    tldr: "A taxi from Riyadh to Hail is about 600 km and takes roughly 5.5 hours on the northern highway. The fare is fixed, confirmed on WhatsApp door-to-door, with rest stops included for the long-distance journey.",
    tldrFacts: [
      { label: "Distance", value: "~600 km" },
      { label: "Time", value: "~5.5 hours" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Riyadh from Hail?", answer: "Riyadh to Hail is about 600 km — roughly a 5.5-hour drive on the northern highway, with rest stops on request." },
      { question: "How much is a taxi from Riyadh to Hail?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, confirmed before booking, with SUVs and vans available for families and luggage." },
      { question: "Are rest stops included on the way to Hail?", answer: "Yes. On this long-distance route the driver includes stops for prayer, food, and rest to keep the journey comfortable." },
    ],
  },

  // ─── Madinah corridors ───
  "madinah-to-jeddah": {
    tldr: "Leaving Madinah for Jeddah city — a Corniche hotel, Al-Balad, a family home or an office — is about 420 km and roughly 4 hours of driving. The car collects you at your Madinah hotel, carries all your luggage, and stops when you ask. Flying out instead? The Madinah to Jeddah Airport page plans the trip around your flight.",
    tldrFacts: [
      { label: "Distance", value: "~420 km" },
      { label: "Time", value: "~4 hours" },
      { label: "Price", value: "Confirmed on WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Madinah from Jeddah?", answer: "Madinah to Jeddah is about 420 km — roughly a 4-hour drive on the Haramain highway." },
      { question: "How much is a taxi from Madinah to Jeddah?", answer: "The exact fare is confirmed on WhatsApp before booking, based on your vehicle choice — sedan, SUV, or van for families and luggage." },
      { question: "Do you pick up from my Madinah hotel?", answer: "Yes. We provide door-to-door pickup from your hotel near Masjid an-Nabawi and take you directly to your Jeddah address, 24/7." },
      { question: "I am flying out of Jeddah. Is this the right page?", answer: "If you are going straight to King Abdulaziz International Airport (JED), book the Madinah to Jeddah Airport transfer instead — it is about 410 km and planned around your flight time. This page is for drop-offs in Jeddah city." },
      { question: "Where in Jeddah can you drop me?", answer: "Anywhere in the city: a Corniche hotel, Al-Balad, a family home or an office. Give us the address or hotel name when you book." },
      { question: "Is the train quicker than a car to Jeddah?", answer: "Between stations, yes. But you need a car from your Madinah hotel to Madinah station and from Jeddah's Al Sulaymaniyah station to your address. With luggage or a family, one private car is usually simpler." },
    ],
  },
  "madinah-to-yanbu": {
    tldr: "A taxi from Madinah to Yanbu is about 240 km and takes roughly 2 hours 50 minutes. The fare is fixed, confirmed on WhatsApp door-to-door, popular for onward Red Sea coastal travel and diving trips.",
    tldrFacts: [
      { label: "Distance", value: "~240 km" },
      { label: "Time", value: "~2 hr 50 min" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Madinah from Yanbu?", answer: "Madinah to Yanbu is about 240 km — roughly a 2 hour 50 minute drive towards the Red Sea coast." },
      { question: "How much is a taxi from Madinah to Yanbu?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, confirmed before booking, with SUVs and vans available." },
      { question: "Do you serve Yanbu Industrial City too?", answer: "Yes. Tell us whether you need Yanbu Al-Bahr or the Industrial City, as the two are far apart, and the driver will take you directly." },
    ],
  },
  "madinah-to-alula": {
    tldr: "A taxi from Madinah to AlUla is about 330 km and takes roughly 3 hours. The fare is fixed, confirmed on WhatsApp door-to-door, popular with pilgrims adding a heritage trip to Hegra and the Old Town after Ziyarah.",
    tldrFacts: [
      { label: "Distance", value: "~330 km" },
      { label: "Time", value: "~3 hours" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Madinah from AlUla?", answer: "Madinah to AlUla is about 330 km — roughly a 3-hour drive, making it an easy heritage trip after visiting Madinah." },
      { question: "How much is a taxi from Madinah to AlUla?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, confirmed before booking, with SUVs recommended for comfort and luggage." },
      { question: "Can I combine Ziyarah with an AlUla heritage trip?", answer: "Yes. Many pilgrims travel from Madinah to AlUla to visit Hegra, Dadan, and the Old Town. We can arrange the transfer and onward sightseeing." },
    ],
  },
  "madinah-to-riyadh": {
    // 2026-12-13 C1 (seo/PROPOSAL-INDEXING-KUWAIT-2026-12-13.md): was a near-mirror of
    // riyadh-to-madinah (70% overlap, GSC "Crawled – currently not indexed"). Rewritten from the
    // Madinah side. Facts: 840 km / 450 min (routes.ts); luggage help, 24 h free cancellation,
    // fixed fare, 15–30 min free waiting (seo/facts.md).
    tldr: "Madinah to Riyadh is about 840 km by road — roughly 7.5 hours of driving, plus prayer and meal stops. A private car collects you from your hotel in the Markaziyah area around Masjid an-Nabawi, a home in Madinah or Madinah Airport (MED), and drives to any Riyadh address or King Khalid International Airport (RUH). One fixed fare is agreed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Distance", value: "~840 km" },
      { label: "Driving time", value: "~7.5 hours" },
      { label: "Pickup", value: "Hotel, home or MED" },
      { label: "Fare", value: "On WhatsApp" },
    ],
    faqs: [
      { question: "What time should we leave Madinah for Riyadh?", answer: "Most travellers leave in the early morning, after Fajr, so they reach Riyadh in the afternoon even with stops. If you are flying out of RUH, work back from the flight: allow the full road day plus a wide margin, and we confirm the pickup time with you on WhatsApp." },
      { question: "Can the driver collect us from a hotel next to Masjid an-Nabawi?", answer: "Yes. Send the hotel name and the driver confirms the closest point the car can reach in the Markaziyah area, then helps carry your luggage to the vehicle. Pickups close to prayer times can take longer, so leave a little slack." },
      { question: "Where in Riyadh can you drop us?", answer: "Any address in Riyadh: a home in the north or east of the city, a hotel in Olaya or on King Fahd Road, an office in KAFD, or the departures area at King Khalid International Airport (RUH)." },
      { question: "How is the Madinah to Riyadh fare set?", answer: "It is one fixed price for the whole vehicle — sedan, SUV or van — agreed on WhatsApp before you book. There is no meter and no surge, and cancellation is free up to 24 hours before pickup." },
    ],
  },
  "madinah-to-tabuk": {
    tldr: "A taxi from Madinah to Tabuk is about 620 km and takes roughly 5.5 hours on the northern highway. The fare is fixed, confirmed on WhatsApp door-to-door, with rest stops included for the long journey north.",
    tldrFacts: [
      { label: "Distance", value: "~620 km" },
      { label: "Time", value: "~5.5 hours" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Madinah from Tabuk?", answer: "Madinah to Tabuk is about 620 km — roughly a 5.5-hour drive on the northern highway towards the Tabuk region and NEOM." },
      { question: "How much is a taxi from Madinah to Tabuk?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, confirmed before booking, with SUVs and vans for families and luggage." },
      { question: "Can I continue to NEOM from Tabuk?", answer: "Yes. Tabuk is the main gateway to the NEOM region, and we can arrange onward transfers to the project zones and the Red Sea coast." },
    ],
  },
  "madinah-to-taif": {
    tldr: "A taxi from Madinah to Taif is about 480 km and takes roughly 4.5 hours, ending on the scenic Al Hada mountain road. The fare is fixed, confirmed on WhatsApp door-to-door, with rest stops on request.",
    tldrFacts: [
      { label: "Distance", value: "~480 km" },
      { label: "Time", value: "~4.5 hours" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Madinah from Taif?", answer: "Madinah to Taif is about 480 km — roughly a 4.5-hour drive, finishing with the scenic mountain climb into Taif." },
      { question: "How much is a taxi from Madinah to Taif?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, confirmed before booking, with SUVs and vans available for families." },
      { question: "Are rest stops included?", answer: "Yes. On this long route the driver includes prayer and rest stops, and an SUV is recommended for comfort on the mountain section." },
    ],
  },

  // ─── Makkah corridors ───
  "makkah-to-madinah-airport": {
    tldr: "A taxi from Makkah to Madinah Airport (MED) is about 450 km and takes roughly 4.5 hours. The fare is fixed, confirmed on WhatsApp door-to-door from your Makkah hotel, with prayer and rest stops for departing pilgrims.",
    tldrFacts: [
      { label: "Distance", value: "~450 km" },
      { label: "Time", value: "~4.5 hours" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Makkah from Madinah airport?", answer: "Makkah to Prince Mohammad Bin Abdulaziz Airport (MED) is about 450 km — roughly a 4.5-hour drive on the Haramain highway." },
      { question: "How much is a taxi from Makkah to Madinah airport?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, confirmed before booking, with SUVs and vans for families and luggage." },
      { question: "Will I have time for my flight?", answer: "Yes. We recommend departing Makkah with comfortable buffer time, and the driver takes you directly to MED departures, with rest stops if needed." },
    ],
  },
  "makkah-to-riyadh": {
    tldr: "A taxi from Makkah to Riyadh is about 870 km and takes roughly 8 hours. The fare is fixed, confirmed on WhatsApp door-to-door, with prayer and rest stops included for the long-distance journey to the capital.",
    tldrFacts: [
      { label: "Distance", value: "~870 km" },
      { label: "Time", value: "~8 hours" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How long is the drive from Makkah to Riyadh?", answer: "Makkah to Riyadh is about 870 km — roughly an 8-hour drive, with prayer and rest stops along the way." },
      { question: "How much is a taxi from Makkah to Riyadh?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, confirmed before booking, with SUVs and vans for families and luggage." },
      { question: "Is this route comfortable for a family?", answer: "Yes. We use spacious, air-conditioned SUVs and vans for long trips, and the driver takes regular rest stops for comfort." },
    ],
  },
  "makkah-to-kaec": {
    tldr: "A taxi from Makkah to King Abdullah Economic City (KAEC) is about 180 km and takes roughly 1 hour 50 minutes. The fare is fixed, confirmed on WhatsApp door-to-door, ideal for business travel to the Red Sea coast.",
    tldrFacts: [
      { label: "Distance", value: "~180 km" },
      { label: "Time", value: "~1 hr 50 min" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Makkah from KAEC?", answer: "Makkah to King Abdullah Economic City (KAEC) is about 180 km — roughly a 1 hour 50 minute drive towards the Red Sea coast." },
      { question: "How much is a taxi from Makkah to KAEC?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, confirmed before booking, with corporate sedans and SUVs available." },
      { question: "Do you serve King Abdullah Port?", answer: "Yes. We provide corporate transfers to KAEC for the port, industrial zones, and business meetings, with professional drivers 24/7." },
    ],
  },
  "makkah-to-yanbu": {
    tldr: "A taxi from Makkah to Yanbu is about 400 km and takes roughly 3 hours 40 minutes on the coastal route. The fare is fixed, confirmed on WhatsApp door-to-door, with rest stops on request.",
    tldrFacts: [
      { label: "Distance", value: "~400 km" },
      { label: "Time", value: "~3 hr 40 min" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Makkah from Yanbu?", answer: "Makkah to Yanbu is about 400 km — roughly a 3 hour 40 minute drive towards the Red Sea coast." },
      { question: "How much is a taxi from Makkah to Yanbu?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, confirmed before booking, with SUVs and vans available for families." },
      { question: "Are rest stops included on this route?", answer: "Yes. The driver includes prayer and rest stops, and tells us whether you need Yanbu city or the Industrial City for a direct drop-off." },
    ],
  },

  // ─── GCC border crossings ───

  // ─── Tourism routes ───
  "alula-airport-to-resorts": {
    // Strengthened 2026-10-02 (replaces the proposed blog article "AlUla Airport
    // to Hotels & Resorts"). Removed "meet & greet" as a guaranteed inclusion.
    tldr: "A private transfer from AlUla International Airport (ULH) to the main resort area is about 30 km and takes around 30 minutes. On-demand taxis at ULH are limited, so pre-book: share your flight number and resort name, and the fare is fixed and confirmed on WhatsApp before booking.",
    tldrFacts: [
      { label: "Distance", value: "~30 km" },
      { label: "Time", value: "~30 min" },
      { label: "Taxis at ULH", value: "Limited — pre-book" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is AlUla airport from the resorts?", answer: "AlUla International Airport (ULH) is about 30 km from the main resort area — roughly a 30-minute transfer. Resorts are spread across the valley and canyons, so share your resort's name for an exact plan." },
      { question: "How much is a transfer from AlUla airport to my resort?", answer: "The fare is fixed and confirmed on WhatsApp before booking, depending on the vehicle and the resort's location." },
      { question: "Are there taxis at AlUla airport?", answer: "On-demand taxis at ULH are limited. Pre-booking is strongly recommended, especially on peak-season weekends." },
      { question: "Can the driver take us to Hegra or the Old Town after check-in?", answer: "Yes — book a driver by the hour or for a full day. Hegra is visited on official ticketed tours, so the driver takes you to and from your tour's departure point." },
      { question: "Which vehicle for a family with luggage?", answer: "A full-size SUV suits most families; a van for larger groups or lots of luggage." },
      { question: "Can we book the return to the airport now too?", answer: "Yes — send your departure flight and we will plan the pickup time from your resort." },
    ],
  },

  "alula-airport-to-banyan-tree": {
    tldr: "A private VIP taxi from AlUla Airport (ULH) to Banyan Tree AlUla is about 35 km and takes around 35 minutes. The fare is fixed, confirmed on WhatsApp in a luxury SUV or VIP sedan, with meet & greet at arrivals for the resort's guests.",
    tldrFacts: [
      { label: "Distance", value: "~35 km" },
      { label: "Time", value: "~35 min" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is AlUla airport from Banyan Tree AlUla?", answer: "AlUla International Airport (ULH) is about 35 km from Banyan Tree AlUla, in Ashar Valley — roughly a 35-minute private transfer through the sandstone canyons." },
      { question: "How much is a private transfer to Banyan Tree AlUla?", answer: "The fare is fixed, confirmed on WhatsApp in a luxury SUV or VIP sedan, confirmed before booking, with meet & greet at arrivals and help with luggage." },
      { question: "Is this a shared shuttle or a private car?", answer: "This is a private, chauffeur-driven vehicle exclusively for you and your party — not a shared shuttle — matching the resort's VIP standard." },
      { question: "Can you arrange a full-day driver for Hegra or Elephant Rock during my stay?", answer: "Yes. We offer full-day and half-day private chauffeur hire from Banyan Tree AlUla to Hegra, Elephant Rock, Dadan, and the Old Town, with flexible waiting time." },
    ],
  },
  "jeddah-to-alula": {
    tldr: "A taxi from Jeddah to AlUla is about 700 km and takes roughly 6.5 hours. The fare is fixed, confirmed on WhatsApp for this coastal-to-desert heritage transfer, with rest stops and comfortable vehicles for the journey.",
    tldrFacts: [
      { label: "Distance", value: "~700 km" },
      { label: "Time", value: "~6.5 hours" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Jeddah from AlUla?", answer: "Jeddah to AlUla is about 700 km — roughly a 6.5-hour drive from the Red Sea coast to the desert heritage valley." },
      { question: "How much is a taxi from Jeddah to AlUla?", answer: "The fare is fixed, confirmed on WhatsApp before booking, with SUVs recommended for comfort over the long journey." },
      { question: "Is it better to fly or drive to AlUla from Jeddah?", answer: "Flying to AlUla (ULH) is faster, but a private car is door-to-door with rest stops. For comfort on the road, we recommend an SUV." },
    ],
  },
  "tabuk-airport-to-neom": {
    tldr: "A taxi from Tabuk Airport (TUU) to NEOM is about 180 km and takes roughly 2 hour 45 minutes. The fare is fixed, confirmed on WhatsApp with meet & greet at arrivals — the main gateway transfer into the NEOM project.",
    tldrFacts: [
      { label: "Distance", value: "~180 km" },
      { label: "Time", value: "~2 hr 45 min" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Tabuk airport from NEOM?", answer: "Tabuk Airport (TUU) is about 180 km from the NEOM zone — roughly a 2 hour 45 minute drive, and the main air gateway to the project." },
      { question: "How much is a taxi from Tabuk airport to NEOM?", answer: "The fare is fixed, confirmed on WhatsApp before booking, with executive SUVs available for business visitors and contractors." },
      { question: "Do I need a permit for NEOM site access?", answer: "Some NEOM gates require access clearance. Confirm your permit in advance so the driver can take you to the correct entry point." },
    ],
  },
  "riyadh-to-neom": {
    tldr: "A taxi from Riyadh to NEOM is about 1530 km and takes roughly 16 hours. The fare is fixed, confirmed on WhatsApp for this elite long-distance transfer, with rest stops and an executive vehicle for the journey north.",
    tldrFacts: [
      { label: "Distance", value: "~1530 km" },
      { label: "Time", value: "~16 hours" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Riyadh from NEOM?", answer: "Riyadh to NEOM is about 1530 km — roughly a 16-hour drive. Many travellers fly to Tabuk or NEOM Bay, but we offer a premium road transfer with rest stops." },
      { question: "How much is a taxi from Riyadh to NEOM?", answer: "The fare is fixed, confirmed on WhatsApp for this elite long-distance transfer, confirmed before booking, with executive SUVs for comfort." },
      { question: "Is flying better for Riyadh to NEOM?", answer: "Flying to Tabuk (TUU) or NEOM Bay (NUM) is much faster. We can arrange the airport transfer at the NEOM end, or a full road transfer if you prefer." },
    ],
  },
  "jeddah-to-neom": {
    tldr: "A taxi from Jeddah to NEOM is about 910 km and takes roughly 11 hours along the Red Sea coast. The fare is fixed, confirmed on WhatsApp for this long-distance transfer, with rest stops and a comfortable vehicle.",
    tldrFacts: [
      { label: "Distance", value: "~910 km" },
      { label: "Time", value: "~11 hours" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Jeddah from NEOM?", answer: "Jeddah to NEOM is about 910 km — roughly a 11-hour drive north along the Red Sea coast." },
      { question: "How much is a taxi from Jeddah to NEOM?", answer: "The fare is fixed, confirmed on WhatsApp before booking, with executive SUVs recommended for comfort on the long journey." },
      { question: "Do I need NEOM site clearance?", answer: "Some NEOM gates require access permits. Confirm your clearance in advance so the driver can take you to the correct entry point." },
    ],
  },
  "abha-airport-to-soudah": {
    tldr: "A taxi from Abha Airport (AHB) to Soudah is about 45 km and takes roughly 50 minutes up the Asir mountain road. The fare is fixed, confirmed on WhatsApp with experienced drivers for the climb to Saudi Arabia's highest peak.",
    tldrFacts: [
      { label: "Distance", value: "~45 km" },
      { label: "Time", value: "~50 min" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Abha airport from Soudah?", answer: "Abha International Airport (AHB) is about 45 km from Soudah — roughly a 50-minute drive up the Asir mountain road to Saudi Arabia's highest peak." },
      { question: "How much is a taxi from Abha airport to Soudah?", answer: "The fare is fixed, confirmed on WhatsApp before booking, with experienced mountain drivers and SUVs for the climb." },
      { question: "Can the driver wait while I explore Soudah?", answer: "Yes. We offer full-day hire with waiting time so you can enjoy Soudah Peak, the cable car, and the viewpoints at your own pace." },
    ],
  },
  "jeddah-to-abha": {
    tldr: "A taxi from Jeddah to Abha is about 690 km and takes roughly 7 to 8 hours, climbing into the cool Asir mountains. The fare is fixed, confirmed on WhatsApp door-to-door, with rest stops included on the long journey south.",
    tldrFacts: [
      { label: "Distance", value: "~690 km" },
      { label: "Time", value: "~7-8 hours" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Jeddah from Abha?", answer: "Jeddah to Abha is about 690 km — roughly a 7 to 8 hour drive from the Red Sea coast into the cool Asir mountains." },
      { question: "How much is a taxi from Jeddah to Abha?", answer: "The fare is fixed, confirmed on WhatsApp before booking, with SUVs recommended for comfort on the long mountain journey." },
      { question: "Are rest stops included on this route?", answer: "Yes. The driver includes prayer and rest stops, and an SUV is recommended for the climb into the Asir highlands." },
    ],
  },
  "taif-to-albaha": {
    tldr: "A taxi from Taif to Al Baha is about 220 km and takes roughly 2 hours 20 minutes on a scenic mountain road between two resort cities. The fare is fixed, confirmed on WhatsApp with experienced drivers for the winding route.",
    tldrFacts: [
      { label: "Distance", value: "~220 km" },
      { label: "Time", value: "~2 hr 20 min" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Taif from Al Baha?", answer: "Taif to Al Baha is about 220 km — roughly a 2 hour 20 minute drive on a scenic mountain road connecting the two resort cities." },
      { question: "How much is a taxi from Taif to Al Baha?", answer: "The fare is fixed, confirmed on WhatsApp before booking, with SUVs available for comfort on the mountain route." },
      { question: "Is the mountain road safe by taxi?", answer: "Yes. Our drivers are experienced on the winding Sarawat mountain roads, and an SUV is a comfortable choice for families." },
    ],
  },
  "jeddah-airport-to-makkah-clock-tower": {
    tldr: "A taxi from Jeddah Airport (JED) to the Makkah Clock Tower hotels (Fairmont, Pullman Zamzam, Abraj Al Bait) is about 85 km and takes roughly 65 minutes. The fare is fixed, confirmed on WhatsApp available 24/7, with door-to-door drop-off and luggage help.",
    tldrFacts: [
      { label: "Distance", value: "~85 km" },
      { label: "Time", value: "~65 min" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is the Makkah Clock Tower from Jeddah airport?", answer: "About 85 km — roughly a 65-minute drive on the Makkah Expressway from King Abdulaziz International Airport (JED) to the Clock Tower hotel complex (Abraj Al Bait), which includes the Fairmont, Pullman Zamzam, and other Haram-adjacent hotels." },
      { question: "How much is a taxi from Jeddah airport to the Clock Tower hotels?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, with SUVs and vans available for families and extra luggage. Confirmed before booking, no surge, tolls included." },
      { question: "Does a Jeddah pickup involve a Miqat stop?", answer: "A pickup in Jeddah does not by itself involve a Miqat stop. Whether a Miqat matters for you depends on where you travelled from and on your own religious circumstances, which we cannot advise on. If your plans include a stop, tell us when you book and we will plan it." },
      { question: "Which hotels are in the Clock Tower complex?", answer: "The Abraj Al Bait complex includes the Fairmont Makkah Clock Royal Tower, Pullman Zamzam Makkah, and several other towers — all directly overlooking Masjid al-Haram. Tell us your specific hotel when booking." },
    ],
  },
  "madinah-airport-to-madinah-markaziyah": {
    tldr: "A taxi from Madinah Airport (MED) to the Central Markaziyah hotels is about 22 km and takes roughly 25 minutes. The fare is fixed, confirmed on WhatsApp available 24/7, with drop-off steps from Al-Masjid an-Nabawi.",
    tldrFacts: [
      { label: "Distance", value: "~22 km" },
      { label: "Time", value: "~25 min" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is Central Markaziyah from Madinah airport?", answer: "About 22 km — roughly a 25-minute drive from Prince Mohammad Bin Abdulaziz International Airport (MED) to the Central Markaziyah hotel district, which sits directly around Al-Masjid an-Nabawi." },
      { question: "How much is a taxi from Madinah airport to Markaziyah hotels?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, with SUVs and vans available for families and extra luggage. Confirmed before booking, no surge, tolls included." },
      { question: "Is there a taxi at Madinah airport at night?", answer: "Yes. We operate 24/7 at MED, including late-night and early-morning arrivals, and track your flight so your driver is waiting even if it's delayed." },
      { question: "How close is the drop-off to the Prophet's Mosque?", answer: "Markaziyah hotels are within walking distance of Al-Masjid an-Nabawi — the driver drops you as close to your hotel entrance as vehicle access allows, especially during prayer-time road closures." },
    ],
  },
  "makkah-clock-tower-to-madinah-markaziyah": {
    tldr: "A taxi from the Makkah Clock Tower hotels to Madinah Central Markaziyah is about 430 km and takes roughly 4 hours 10 minutes via the Haramain Highway. The fare is fixed, confirmed on WhatsApp with prayer and rest stops on request.",
    tldrFacts: [
      { label: "Distance", value: "~430 km" },
      { label: "Time", value: "~4h 10m" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Stops", value: "Prayer & rest on request" },
    ],
    faqs: [
      { question: "How far is it from Makkah Clock Tower hotels to Madinah?", answer: "About 430 km — roughly a 4 hour 10 minute drive via the Haramain Highway, direct from the Clock Tower hotel complex to the Central Markaziyah hotels around the Prophet's Mosque." },
      { question: "How much is a taxi from Makkah Clock Tower to Madinah?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, with SUVs and vans available for families and extra luggage. Confirmed before booking, no surge, tolls included." },
      { question: "Can we stop for prayer on the way to Madinah?", answer: "Yes. Tell us when you book and the driver plans prayer and rest stops along the Haramain Highway." },
      { question: "Are rest stops included on the drive?", answer: "Yes, brief stops for prayer or refreshments along the highway are included at no extra charge — just let the driver know." },
    ],
  },
  "makkah-hotels-to-taif-resorts": {
    tldr: "A taxi from Makkah Haram-area hotels to the Al-Hada and Shafa mountain resorts of Taif is about 85 km and takes roughly 75 minutes. The fare is fixed, confirmed on WhatsApp available 24/7, ideal as a day trip or resort-hotel transfer.",
    tldrFacts: [
      { label: "Distance", value: "~85 km" },
      { label: "Time", value: "~75 min" },
      { label: "Fare", value: "On WhatsApp" },
      { label: "Route", value: "Al-Hada mountain road" },
    ],
    faqs: [
      { question: "How far are the Taif resorts from Makkah hotels?", answer: "About 85 km — roughly a 75-minute drive on the Al-Hada mountain road, from the Makkah Haram area up to the resort hotels of Al-Hada and Shafa in Taif." },
      { question: "How much is a taxi from Makkah to Taif resorts?", answer: "The fare is fixed, confirmed on WhatsApp for a sedan, with SUVs recommended for the mountain road and extra luggage. Agreed before booking, no meter and no surge." },
      { question: "Can we stop at the rose distilleries?", answer: "Yes — this route is popular as a day trip that includes a stop at the Taif rose distilleries and gardens. Mention it when booking so the driver plans the stop into your day." },
      { question: "Is this a good day trip from Makkah?", answer: "Yes. Taif's cooler mountain climate, the Al-Hada cable car, and the rose season (spring) make it a popular half-day or full-day escape from Makkah — book a return trip or hourly hire if you want the driver to wait." },
    ],
  },
  "riyadh-airport-to-kafd-hotels": {
    // Strengthened 2026-10-02 (replaces the proposed blog article "Riyadh Airport
    // to KAFD"). P0: removed "60 minutes of free waiting", "flight tracking",
    // "name sign" and "tolls included" (not confirmed in seo/facts.md). Metro
    // Line 4 fact from seo/venues.md.
    tldr: "Riyadh Airport (RUH) to KAFD and the Olaya business-district hotels is about 40 km — roughly 35 minutes off-peak, longer at weekday commuter peaks. A private transfer goes straight to your hotel or office entrance at a fixed fare confirmed on WhatsApp; the Riyadh Metro's Yellow Line also links the airport with KAFD for light travellers.",
    tldrFacts: [
      { label: "Distance", value: "~40 km" },
      { label: "Time", value: "~35 min off-peak" },
      { label: "Metro", value: "Yellow Line to KAFD" },
      { label: "Hours", value: "24/7" },
    ],
    faqs: [
      { question: "How far is KAFD from Riyadh airport?", answer: "About 40 km — roughly 35 minutes from King Khalid International Airport (RUH) to the King Abdullah Financial District (KAFD) and Olaya with clear roads. Morning and late-afternoon peaks can add significantly to that." },
      { question: "How much is a transfer from Riyadh airport to KAFD?", answer: "The fare is fixed and confirmed on WhatsApp before booking — executive sedans, SUVs and luxury sedans are available. No meter and no surge." },
      { question: "Car or metro from RUH to KAFD?", answer: "The Riyadh Metro's Line 4 (Yellow) runs between the airport (Terminals 1–2) and KAFD — good if you travel light and your destination is near a station. With luggage, a team, or a hotel or office entrance to reach, a car is simpler." },
      { question: "Can I go straight to a meeting?", answer: "Yes. Book the airport transfer with hours added so the same car takes you to the meeting and then the hotel." },
      { question: "Do you offer executive vehicles?", answer: "Yes — a luxury sedan such as a Mercedes S-Class or a full-size SUV can be booked through our partner network for corporate and VIP arrivals." },
      { question: "What if my flight is delayed?", answer: "Share your flight number when you book and we check it before pickup, so the pickup is planned around your actual arrival." },
      { question: "Can my company get an invoice?", answer: "Yes. Company invoices are available on request; corporate invoicing can be arranged through our sister company." },
    ],
  },

};

// Explicit inbound links from the highest-traffic Makkah route page — the
// generic RouteRelatedLinks same-city matching doesn't reliably surface these
// (crowded out by other jeddah-airport-* routes), so without this block these
// 6 pages would have no real inbound internal link and risk staying orphaned.
const MAKKAH_HOTEL_ROUTES: { slug: string; hotel: string }[] = [
  { slug: "jeddah-airport-to-fairmont-makkah", hotel: "Fairmont Makkah Clock Royal Tower" },
  { slug: "jeddah-airport-to-swissotel-makkah", hotel: "Swissotel Al Maqam Makkah" },
  { slug: "jeddah-airport-to-pullman-zamzam-makkah", hotel: "Pullman Zamzam Makkah" },
  { slug: "jeddah-airport-to-conrad-makkah", hotel: "Conrad Makkah" },
  { slug: "jeddah-airport-to-hilton-suites-makkah", hotel: "Hilton Suites Makkah" },
  { slug: "jeddah-airport-to-makkah-clock-tower", hotel: "Makkah Clock Tower Hotels (Abraj Al Bait)" },
];

// Explicit inbound links for routes that RouteRelatedLinks' same-city
// substring matching (slice(0,5)) reliably crowds out — same orphan-page
// risk as MAKKAH_HOTEL_ROUTES above, confirmed via
// scripts/check_route_link_density.ts. Placed on each corridor's highest-
// traffic flagship page so they inherit real link equity, not just the
// baseline /routes hub listing every route already gets.
const MORE_JEDDAH_MAKKAH_ROUTES: { slug: string; label: string; distance: number; price: number }[] = [
  { slug: "jeddah-airport-to-jeddah-city", label: "Jeddah Airport to Jeddah City", distance: 20, price: 80 },
  { slug: "jeddah-to-haramain-station", label: "Jeddah to Haramain Station", distance: 15, price: 70 },
  { slug: "makkah-to-jeddah", label: "Makkah to Jeddah", distance: 85, price: 150 },
  { slug: "jeddah-airport-to-kaec", label: "Jeddah Airport to KAEC", distance: 100, price: 180 },
  { slug: "makkah-to-kaec", label: "Makkah to KAEC", distance: 180, price: 250 },
  { slug: "makkah-to-yanbu", label: "Makkah to Yanbu", distance: 400, price: 350 },
];

const MORE_MADINAH_ROUTES: { slug: string; label: string; distance: number; price: number }[] = [
  { slug: "madinah-airport-to-madinah-markaziyah", label: "Madinah Airport to Markaziyah Hotels", distance: 22, price: 120 },
  { slug: "makkah-clock-tower-to-madinah-markaziyah", label: "Makkah Clock Tower to Madinah Markaziyah Hotels", distance: 430, price: 499 },
  { slug: "madinah-to-yanbu", label: "Madinah to Yanbu", distance: 240, price: 200 },
];

const MORE_RIYADH_ROUTES: { slug: string; label: string; distance: number; price: number }[] = [
  { slug: "riyadh-airport-to-kafd-hotels", label: "Riyadh Airport to KAFD & Olaya Hotels", distance: 40, price: 150 },
  { slug: "riyadh-to-madinah", label: "Riyadh to Madinah", distance: 840, price: 550 },
  { slug: "riyadh-to-alahsa", label: "Riyadh to Al Ahsa", distance: 330, price: 280 },
  { slug: "riyadh-to-hail", label: "Riyadh to Hail", distance: 600, price: 450 },
  { slug: "riyadh-to-taif", label: "Riyadh to Taif", distance: 785, price: 0 },
  { slug: "riyadh-to-abudhabi", label: "Riyadh to Abu Dhabi, UAE", distance: 850, price: 1100 },
];

// Explicit cross-links between the 3 Saudi-to-Abu-Dhabi corridor pages —
// RouteRelatedLinks' generic same-city substring match gets crowded out here
// (Riyadh/Dammam/Jeddah each appear in dozens of unrelated routes), so without
// this the 3 pages would rarely link to each other. Rendered on all 3.




const EP_RIYADH_LINKS: Record<string, { heading: string; links: { href: string; label: string }[] }> = {
  // Added 2026-12-19 (Dammam plan).
  "dammam-to-jubail": {
    heading: "Planning the Dammam to Jubail trip",
    links: [
      { href: "/routes/jubail-to-dammam", label: "Return leg: Jubail to Dammam" },
      { href: "/routes/dammam-airport-to-jubail", label: "Landing at DMM: airport to Jubail" },
      { href: "/locations/jubail", label: "Private cars in and around Jubail" },
      { href: "/routes/jubail-to-riyadh", label: "Jubail to Riyadh private car" },
      { href: "/locations/dammam", label: "Taxi and private cars in Dammam" },
    ],
  },
  "jubail-to-dammam": {
    heading: "Planning the Jubail to Dammam trip",
    links: [
      { href: "/routes/dammam-to-jubail", label: "Going back: Dammam to Jubail" },
      { href: "/routes/jubail-to-dammam-airport", label: "Catching a flight: Jubail to Dammam Airport (DMM)" },
      { href: "/locations/alkhobar", label: "Private cars in Al Khobar" },
      { href: "/routes/dammam-to-manama", label: "On to Bahrain over the causeway" },
      { href: "/locations/dammam", label: "Taxi and private cars in Dammam" },
    ],
  },
  "dammam-to-madinah": {
    heading: "Planning the Dammam to Madinah trip",
    links: [
      { href: "/routes/dammam-to-makkah", label: "Dammam to Makkah private car" },
      { href: "/routes/dammam-to-riyadh", label: "Dammam to Riyadh, if you want to break the journey" },
      { href: "/routes/riyadh-to-madinah", label: "Riyadh to Madinah, the second half of the road" },
      { href: "/locations/madinah", label: "Private cars in Madinah" },
      { href: "/locations/dammam", label: "Taxi and private cars in Dammam" },
    ],
  },
  "jeddah-to-albaha": {
    heading: "Planning the Jeddah to Al Baha trip",
    links: [
      { href: "/routes/jeddah-to-taif", label: "Jeddah to Taif private car" },
      { href: "/routes/jeddah-to-abha", label: "Jeddah to Abha, further south" },
      { href: "/locations/jeddah", label: "Taxi and private cars in Jeddah" },
    ],
  },
  "jeddah-to-rabigh": {
    heading: "Planning the Jeddah to Rabigh trip",
    links: [
      { href: "/routes/jeddah-to-kaec", label: "Jeddah to King Abdullah Economic City" },
      { href: "/routes/jeddah-to-yanbu", label: "Jeddah to Yanbu, further north" },
      { href: "/locations/jeddah", label: "Taxi and private cars in Jeddah" },
    ],
  },
  "jeddah-to-hail": {
    heading: "Planning the Jeddah to Hail trip",
    links: [
      { href: "/routes/jeddah-to-madinah", label: "Jeddah to Madinah, if you stop on the way" },
      { href: "/routes/riyadh-to-hail", label: "Riyadh to Hail private car" },
      { href: "/locations/jeddah", label: "Taxi and private cars in Jeddah" },
    ],
  },
  "jeddah-to-najran": {
    heading: "Planning the Jeddah to Najran trip",
    links: [
      { href: "/routes/jeddah-to-abha", label: "Jeddah to Abha, if you stop on the way" },
      { href: "/routes/najran-to-abha", label: "Najran to Abha private car" },
      { href: "/locations/jeddah", label: "Taxi and private cars in Jeddah" },
    ],
  },
  "dammam-to-abha": {
    heading: "Planning the Dammam to Abha trip",
    links: [
      { href: "/routes/riyadh-to-abha", label: "Riyadh to Abha, if you stop in Riyadh" },
      { href: "/routes/dammam-to-riyadh", label: "Dammam to Riyadh private car" },
      { href: "/locations/abha", label: "Private cars in Abha" },
      { href: "/locations/dammam", label: "Taxi and private cars in Dammam" },
    ],
  },
  "dammam-to-taif": {
    heading: "Planning the Dammam to Taif trip",
    links: [
      { href: "/routes/dammam-to-makkah", label: "Going straight on to Makkah" },
      { href: "/routes/riyadh-to-taif", label: "Riyadh to Taif, if you stop in Riyadh" },
      { href: "/guides/meeqat-locations", label: "Miqat locations for Umrah" },
      { href: "/locations/dammam", label: "Taxi and private cars in Dammam" },
    ],
  },
  "dammam-to-tabuk": {
    heading: "Planning the Dammam to Tabuk trip",
    links: [
      { href: "/routes/riyadh-to-tabuk", label: "Riyadh to Tabuk, if you stop in Riyadh" },
      { href: "/routes/dammam-to-riyadh", label: "Dammam to Riyadh private car" },
      { href: "/locations/dammam", label: "Taxi and private cars in Dammam" },
    ],
  },
  "dammam-to-hafar-al-batin": {
    heading: "Planning the Dammam to Hafar Al Batin trip",
    links: [
      { href: "/routes/riyadh-to-hafar-al-batin", label: "Riyadh to Hafar Al Batin private car" },
      { href: "/routes/dammam-to-kuwait", label: "On to Kuwait City" },
      { href: "/airports/king-fahd-dammam", label: "King Fahd International Airport (DMM) transfers" },
      { href: "/locations/dammam", label: "Taxi and private cars in Dammam" },
    ],
  },
  "riyadh-to-abha": {
    heading: "Planning the Riyadh to Abha trip",
    links: [
      { href: "/locations/abha", label: "Private cars in Abha and Asir" },
      { href: "/routes/abha-airport-to-soudah", label: "Abha airport to Al Soudah" },
      { href: "/routes/jeddah-to-abha", label: "Coming from the west coast: Jeddah to Abha" },
      { href: "/fleet/gmc-yukon-xl", label: "GMC Yukon XL for a family with luggage" },
      { href: "/fleet/hyundai-staria", label: "Hyundai Staria for larger families" },
    ],
  },
  "riyadh-to-buraydah": {
    heading: "More Qassim trips",
    links: [
      { href: "/routes/buraydah-to-riyadh", label: "Return leg: Buraydah to Riyadh" },
      { href: "/routes/riyadh-to-al-qassim-airport", label: "Riyadh to Qassim airport (ELQ)" },
    ],
  },
  "buraydah-to-riyadh": {
    heading: "Planning the Buraydah to Riyadh trip",
    links: [
      { href: "/routes/riyadh-to-buraydah", label: "Return leg: Riyadh to Buraydah" },
      { href: "/routes/riyadh-to-al-qassim-airport", label: "Riyadh to Qassim airport (ELQ)" },
      { href: "/airports/king-khalid-riyadh", label: "Going on to a flight at King Khalid Airport (RUH)" },
      { href: "/locations/riyadh", label: "Private cars across Riyadh" },
    ],
  },
  "dammam-to-alahsa": {
    heading: "Planning the Dammam to Al Ahsa trip",
    links: [
      { href: "/airports/king-fahd-dammam", label: "Arriving at King Fahd International Airport (DMM)" },
      { href: "/routes/alahsa-to-doha", label: "Going on to Qatar: Al Ahsa to Doha" },
      { href: "/routes/riyadh-to-alahsa", label: "Coming from the capital: Riyadh to Al Ahsa" },
      { href: "/locations/dammam", label: "Private cars in Dammam" },
      { href: "/locations/alkhobar", label: "Private cars in Al Khobar" },
    ],
  },
  "abha-to-riyadh": {
    heading: "Planning the Abha to Riyadh trip",
    links: [
      { href: "/routes/riyadh-to-abha", label: "Return leg: Riyadh to Abha" },
      { href: "/locations/abha", label: "Private cars in Abha" },
      { href: "/airports/king-khalid-riyadh", label: "Going on to a flight at King Khalid Airport (RUH)" },
      { href: "/locations/riyadh", label: "Private cars across Riyadh" },
    ],
  },
  "riyadh-to-tabuk": {
    heading: "Planning the Riyadh to Tabuk trip",
    links: [
      { href: "/locations/tabuk", label: "Private cars in Tabuk" },
      { href: "/airports/tabuk-regional", label: "Tabuk Regional Airport transfers" },
      { href: "/routes/tabuk-airport-to-neom", label: "Going on to NEOM from Tabuk" },
      { href: "/routes/tabuk-to-madinah", label: "Tabuk to Madinah" },
    ],
  },
  "riyadh-to-jazan": {
    heading: "Planning the Riyadh to Jazan trip",
    links: [
      { href: "/locations/jizan", label: "Private cars in Jazan" },
      { href: "/routes/riyadh-to-abha", label: "Breaking the trip: Riyadh to Abha" },
      { href: "/routes/abha-to-jizan", label: "Abha to Jazan" },
      { href: "/airports/jizan-regional", label: "Jazan airport transfers" },
    ],
  },
  "jeddah-to-tabuk": {
    heading: "Planning the Jeddah to Tabuk trip",
    links: [
      { href: "/locations/tabuk", label: "Private cars in Tabuk" },
      { href: "/airports/king-abdulaziz-jeddah", label: "Arriving at King Abdulaziz Airport (JED)" },
      { href: "/routes/jeddah-to-madinah", label: "Stopping on the way: Jeddah to Madinah" },
      { href: "/routes/tabuk-airport-to-neom", label: "Going on to NEOM from Tabuk" },
    ],
  },
  "hail-to-riyadh": {
    heading: "Planning the Hail to Riyadh trip",
    links: [
      { href: "/routes/riyadh-to-hail", label: "Return leg: Riyadh to Hail" },
      { href: "/routes/buraydah-to-riyadh", label: "Buraydah to Riyadh" },
      { href: "/airports/king-khalid-riyadh", label: "Going on to a flight at King Khalid Airport (RUH)" },
      { href: "/locations/riyadh", label: "Private cars across Riyadh" },
    ],
  },
  "alahsa-to-riyadh": {
    heading: "Planning the Al Ahsa to Riyadh trip",
    links: [
      { href: "/routes/riyadh-to-alahsa", label: "Return leg: Riyadh to Al Ahsa" },
      { href: "/routes/alahsa-to-doha", label: "Al Ahsa to Doha" },
      { href: "/airports/king-khalid-riyadh", label: "Going on to a flight at King Khalid Airport (RUH)" },
      { href: "/locations/riyadh", label: "Private cars across Riyadh" },
    ],
  },
  "taif-to-jeddah": {
    heading: "Planning the Taif to Jeddah trip",
    links: [
      { href: "/routes/jeddah-to-taif", label: "Return leg: Jeddah to Taif" },
      { href: "/airports/king-abdulaziz-jeddah", label: "Going on to a flight at King Abdulaziz Airport (JED)" },
      { href: "/routes/taif-to-makkah", label: "Taif to Makkah" },
      { href: "/locations/taif", label: "Private cars in Taif" },
    ],
  },
  "tabuk-to-madinah": {
    heading: "Planning the Tabuk to Madinah trip",
    links: [
      { href: "/routes/madinah-to-tabuk", label: "Return leg: Madinah to Tabuk" },
      { href: "/routes/madinah-to-makkah", label: "Going on for Umrah: Madinah to Makkah" },
      { href: "/airports/prince-mohammad-madinah", label: "Madinah airport (MED) transfers" },
      { href: "/locations/madinah", label: "Private cars in Madinah" },
    ],
  },
  "riyadh-to-yanbu": {
    heading: "Planning the Riyadh to Yanbu trip",
    links: [
      { href: "/locations/yanbu", label: "Private cars in Yanbu" },
      { href: "/routes/riyadh-to-madinah", label: "Stopping on the way: Riyadh to Madinah" },
      { href: "/routes/madinah-to-yanbu", label: "Madinah to Yanbu" },
      { href: "/routes/jeddah-to-yanbu", label: "Jeddah to Yanbu" },
    ],
  },
  "riyadh-to-najran": {
    heading: "Planning the Riyadh to Najran trip",
    links: [
      { href: "/routes/najran-to-abha", label: "Going on: Najran to Abha" },
      { href: "/routes/riyadh-to-abha", label: "Riyadh to Abha" },
      { href: "/locations/riyadh", label: "Private cars across Riyadh" },
    ],
  },
  "makkah-to-abha": {
    heading: "Planning the Makkah to Abha trip",
    links: [
      { href: "/locations/abha", label: "Private cars in Abha" },
      { href: "/routes/abha-to-jeddah", label: "Abha to Jeddah" },
      { href: "/routes/makkah-to-taif", label: "Makkah to Taif" },
      { href: "/locations/makkah", label: "Private cars in Makkah" },
    ],
  },
  "jubail-to-riyadh": {
    heading: "Planning the Jubail to Riyadh trip",
    links: [
      { href: "/locations/jubail", label: "Private cars in and around Jubail" },
      { href: "/routes/jubail-to-dammam-airport", label: "Flying instead: Jubail to Dammam Airport (DMM)" },
      { href: "/routes/dammam-to-riyadh", label: "Starting in Dammam: Dammam to Riyadh taxi" },
      { href: "/airports/king-khalid-riyadh", label: "Going on to a flight at King Khalid Airport (RUH)" },
      { href: "/routes/riyadh-to-dammam", label: "Riyadh to the Eastern Province" },
    ],
  },
  "dammam-to-riyadh": {
    heading: "Planning the Dammam to Riyadh trip",
    links: [
      { href: "/routes/riyadh-to-dammam", label: "Return leg: Riyadh to Dammam private car" },
      { href: "/distance/riyadh-to-dammam", label: "Riyadh–Dammam road distance and drive time" },
      { href: "/blog/riyadh-to-dammam-taxi-price-train-or-flight", label: "Car, train or flight between Riyadh and Dammam" },
      { href: "/airports/king-khalid-riyadh", label: "Arriving at King Khalid International Airport (RUH)" },
      { href: "/routes/alkhobar-to-riyadh", label: "Starting in Al Khobar instead" },
      { href: "/routes/jubail-to-riyadh", label: "Starting in Jubail: Jubail to Riyadh" },
      { href: "/locations/dammam", label: "Car service within Dammam" },
      // 2026-12-13 L6b: dammam-to-jeddah had only 6 inbound links ("Discovered – not indexed").
      { href: "/routes/dammam-to-jeddah", label: "Dammam to Jeddah across the Kingdom" },
    ],
  },
  "alkhobar-to-riyadh": {
    heading: "Planning the Al Khobar to Riyadh trip",
    links: [
      { href: "/routes/riyadh-to-alkhobar", label: "Return leg: Riyadh to Al Khobar" },
      { href: "/distance/riyadh-to-alkhobar", label: "How far Riyadh is from Al Khobar by road" },
      { href: "/routes/manama-to-riyadh", label: "Coming from Bahrain: Manama to Riyadh by car" },
      { href: "/routes/dammam-to-riyadh", label: "Pickup in Dammam: Dammam to Riyadh taxi" },
      { href: "/locations/alkhobar", label: "Private car service in Al Khobar" },
    ],
  },
  "dammam-to-makkah": {
    heading: "Planning the Dammam to Makkah trip",
    links: [
      { href: "/routes/riyadh-to-makkah", label: "Riyadh to Makkah private car (the second half of the road)" },
      { href: "/routes/dammam-to-riyadh", label: "Dammam to Riyadh taxi, if you want to break the journey" },
      { href: "/routes/dammam-to-jeddah", label: "Dammam to Jeddah private car" },
      { href: "/guides/meeqat-locations", label: "Miqat locations for Umrah: which one applies to you" },
      { href: "/services/umrah-transport", label: "Umrah transport for families and groups" },
      { href: "/locations/dammam", label: "Private car service in Dammam" },
    ],
  },
  "riyadh-to-alkhobar": {
    heading: "Related Eastern Province trips",
    links: [
      { href: "/routes/alkhobar-to-riyadh", label: "Going back: Al Khobar to Riyadh taxi" },
      { href: "/distance/riyadh-to-alkhobar", label: "Riyadh to Al Khobar distance guide" },
    ],
  },
};

// Static fallback from ROUTES_DATA — used when the DB is unreachable (flaky
// pooler at build time) OR the slug exists in ROUTES_DATA but isn't seeded in
// the DB yet (e.g. newly added cross-border routes). Keeps every route in
// ROUTES_DATA renderable without depending on the database at build time.
type DbRoute = NonNullable<Awaited<ReturnType<typeof db.route.findUnique>>>;
function staticRouteFallback(slug: string): DbRoute | null {
  const s = ROUTES_DATA.find((r) => r.slug === slug);
  if (!s) return null;
  return {
    id: s.slug,
    fromCity: s.fromCity,
    toCity: s.toCity,
    fromCityAr: s.fromCityAr,
    toCityAr: s.toCityAr,
    distance: s.distance,
    duration: s.duration,
    basePrice: s.basePrice,
    popular: s.popular ?? false,
    description: s.description ?? null,
    descriptionAr: s.descriptionAr ?? null,
    slug: s.slug,
    priceOnRequest: false,
  } as DbRoute;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  // RSI cluster (2026-10-08): bespoke pages, metadata lives with the page data.
  const rsi = RSI_ROUTE_PAGES[slug];
  if (rsi) {
    return {
      title: rsi.metaTitle,
      description: rsi.metaDescription,
      alternates: { canonical: `https://taxisaudiarabia.com/routes/${slug}` },
      openGraph: {
        title: rsi.ogTitle,
        description: rsi.ogDescription,
        type: "website",
        url: `https://taxisaudiarabia.com/routes/${slug}`,
        images: [{ url: "/red-sea/rsi-og.png", width: 1200, height: 630, alt: "Illustration of a private transfer from Red Sea International Airport to the Red Sea coast" }],
      },
      twitter: { card: "summary_large_image", title: rsi.metaTitle, description: rsi.metaDescription, images: ["/red-sea/rsi-og.png"] },
    };
  }
  // Southern corridor (2026-10-27): bespoke pages, metadata lives with the page data.
  const south = SOUTHERN_ROUTE_PAGES[slug] ?? JEDDAH_INTERCITY_ROUTE_PAGES[slug] ?? TAIF_ROUTE_PAGES[slug];
  if (south) {
    return {
      title: south.metaTitle,
      description: south.metaDescription,
      alternates: {
        canonical: `https://taxisaudiarabia.com/routes/${slug}`,
        // Keep hreflang for bespoke pages that have an Arabic twin (e.g. jeddah-to-taif).
        ...(AR_ROUTE_SLUGS.includes(slug)
          ? { languages: { en: `https://taxisaudiarabia.com/routes/${slug}`, ar: `https://taxisaudiarabia.com/ar/routes/${slug}`, "x-default": `https://taxisaudiarabia.com/routes/${slug}` } }
          : {}),
      },
      openGraph: { title: south.metaTitle, description: south.metaDescription, type: "website", url: `https://taxisaudiarabia.com/routes/${slug}`, images: DEFAULT_OG_IMAGES },
      twitter: { card: "summary_large_image", title: south.metaTitle, description: south.metaDescription },
    };
  }
  // A transient DB hiccup here must not fail metadata for this one page,
  // let alone abort the static build for every page on the site (this is
  // the same class of bug fixed in airports/[slug] and locations/[city] —
  // it just hadn't hit routes/[slug] yet).
  let route: Awaited<ReturnType<typeof db.route.findUnique>> = null;
  try {
    route = await db.route.findUnique({ where: { slug } });
  } catch (error) {
    console.error(`❌ Route metadata fetch failed for ${slug}.`, error);
  }

  if (!route) route = staticRouteFallback(slug);
  if (!route) return { title: "Route Not Found" };

  // Hotel-specific destinations (e.g. "Fairmont Makkah Clock Royal Tower")
  // push the full title well past the ~600px truncation point — drop the
  // brand suffix when the route name itself is already long.
  const routeLabel = `Taxi ${route.fromCity} to ${route.toCity}`;
  // Per-slug overrides below match literal Search Console query phrasing for
  // pages that already get impressions but zero clicks — title/CTR fixes
  // only, no price or content claims changed. Formula below still covers
  // every other route.
  // 2026-10-03 (owner-approved title tests): CTR fixes on UAE/Bahrain pages with
  // impressions but ~0 clicks — titles now mirror GSC queries ("by road",
  // "car with driver", "riyadh to bahrain") + the distance.
  const TITLE_OVERRIDES: Record<string, string> = {
    // 2026-11-28 owner-approved title (seo/CTR-BATCH-2026-11-28.md) T2/T3. Were the generic "Taxi X to Y | Taxi Saudi Arabia".
    "jubail-to-dammam-airport": "Jubail to Dammam Airport Taxi — 90 km, Private Car, 24/7",
    "jeddah-to-abha": "Jeddah to Abha Taxi — 690 km Private Car to Abha & Khamis Mushait",
    // 2026-12-14: GSC 90d = ~700 impressions on "madina/tabuk to madinah distance"
    // queries at pos ~8-9 with 0 clicks; the generic title never showed the
    // distance. Keeps "Madinah to Tabuk Taxi" for the query that does click.
    "madinah-to-tabuk": "Madinah to Tabuk Taxi — 620 km, About 5.5 Hours by Road",
    "riyadh-to-al-qassim-airport": "Riyadh to Al Qassim Airport Taxi | Private Transfer to ELQ",
    "red-sea-airport-to-alula": "Red Sea Airport (RSI) to AlUla Private Transfer | ~260 km",
    "alula-to-madinah": "AlUla to Madinah Private Transfer | ~330 km, Door to Door",
    "alula-to-riyadh": "AlUla to Riyadh by Road — Private Car with Driver, 1,050 km",
    "alula-to-jeddah": "AlUla to Jeddah Private Transfer | ~700 km by Road",
    "amaala-to-alula": "AMAALA to AlUla Private Transfer | Red Sea to AlUla",
    "alula-to-amaala": "AlUla to AMAALA Private Transfer | AlUla to the Red Sea",
    "neom-to-alula": "NEOM to AlUla Private Transfer | ~400 km",
    "alula-to-neom": "AlUla to NEOM Private Transfer | ~400 km",
    "alula-to-red-sea-airport": "AlUla to Red Sea Airport (RSI) Private Transfer | ~260 km",
    "riyadh-to-manama": "Riyadh to Bahrain by Car — Private Driver to Manama, 450 km",
    "riyadh-to-abudhabi": "Riyadh to Abu Dhabi by Road — Private Car with Driver, 850 km",
    "abudhabi-to-riyadh": "Abu Dhabi to Riyadh Private Car with Driver | UAE to Saudi",
    // 2026-12-13 owner-approved QW1-C (seo/PROPOSAL-INDEXING-KUWAIT-2026-12-13.md).
    // Was "Jubail to Kuwait City Private Transfer | Khafji Border" — GSC 12mo 1.3% CTR at pos 9.0.
    "jubail-to-kuwait": "Jubail to Kuwait by Road — Private Car, 375 km via Khafji",
    "dammam-airport-to-doha": "Dammam Airport to Doha Private Transfer | DMM to Qatar",
    "alkhobar-to-doha": "Al Khobar to Doha Private Transfer | Khobar to Qatar by Car",
    "doha-to-alahsa": "Doha to Al Ahsa Private Transfer | Qatar to Hofuf by Car",
    "haql-to-aqaba": "Haql to Aqaba Private Transfer | Saudi Arabia to Jordan",
    "dammam-airport-to-bahrain": "Dammam Airport to Bahrain Taxi & Private Transfer | DMM",
    "bahrain-to-dammam-airport": "Bahrain to Dammam Airport Taxi & Private Transfer | DMM",
    "riyadh-to-taif": "Riyadh to Taif Private Car | 785 km Door-to-Door Transfer",
    "jeddah-airport-to-makkah": "Taxi Jeddah Airport to Makkah — Fare, Distance & Booking",
    "makkah-to-madinah": "Makkah to Madinah Taxi — Hotel to Hotel, ~430 km, 4–5 Hours",
    "riyadh-to-dammam": "Riyadh to Dammam Taxi | Private Car & Chauffeur",
    // 2026-12-14: new page; GSC shows "jubail to riyadh taxi fare / price" with no page to answer it.
    "riyadh-to-abha": "Riyadh to Abha Private Car — 950 km, GMC or Sedan",
    // 2026-12-19 new Riyadh routes.
    "riyadh-to-albaha": "Riyadh to Al Baha Private Car — About 900 km, Door to Door",
    "riyadh-to-hafar-al-batin": "Riyadh to Hafar Al Batin Private Car — About 505 km",
    "riyadh-to-arar": "Riyadh to Arar Private Car — About 1,060 km, Door to Door",
    "riyadh-to-sakaka": "Riyadh to Sakaka (Al Jouf) Private Car — About 870 km",
    "riyadh-to-alkharj": "Riyadh to Al Kharj Taxi & Private Car — About 100 km",
    "riyadh-to-muscat": "Riyadh to Muscat by Road — Private Car to Oman, ~1,300 km",
    "dammam-to-jubail": "Dammam to Jubail Taxi — Private Car, ~95 km, About 1 Hour",
    "jubail-to-dammam": "Jubail to Dammam Taxi — Private Car to Dammam & Khobar",
    // 2026-12-21 new Jeddah routes.
    "jeddah-to-albaha": "Jeddah to Al Baha by Car — Private Driver, ~390 km, 4–5 Hours",
    "jeddah-to-rabigh": "Jeddah to Rabigh Taxi — Private Car, ~160 km, Same-Day Return",
    "jeddah-to-hail": "Jeddah to Hail by Car — Private Driver, ~835 km, Door to Door",
    "jeddah-to-najran": "Jeddah to Najran by Car — Private Driver, ~850–900 km",
    "dammam-to-madinah": "Dammam to Madinah by Road — Private Car, ~1,230 km",
    "dammam-to-abha": "Dammam to Abha by Road — Private Car with Driver, ~1,350 km",
    "dammam-to-taif": "Dammam to Taif Private Car — ~1,200 km, Door to Door",
    "dammam-to-tabuk": "Dammam to Tabuk by Road — Private Car, ~1,630 km",
    "dammam-to-hafar-al-batin": "Dammam to Hafar Al Batin Taxi — Private Car, ~485 km",
    "buraydah-to-riyadh": "Buraydah to Riyadh Private Car — 350 km, Same-Day Return",
    "dammam-to-alahsa": "Dammam to Al Ahsa Private Car — 155 km, From DMM & Khobar",
    "abha-to-riyadh": "Abha to Riyadh Private Car — 950 km, GMC or Sedan",
    "riyadh-to-tabuk": "Riyadh to Tabuk Private Car — 1,320 km, Door to Door",
    "riyadh-to-jazan": "Riyadh to Jazan Private Car — 1,110 km via Abha",
    "jeddah-to-tabuk": "Jeddah to Tabuk Private Car — 975 km, Door to Door",
    "hail-to-riyadh": "Hail to Riyadh Private Car — 600 km, Door to Door",
    "alahsa-to-riyadh": "Al Ahsa to Riyadh Private Car — 330 km, Same-Day Return",
    "taif-to-jeddah": "Taif to Jeddah Private Car — 170 km to City or JED",
    "tabuk-to-madinah": "Tabuk to Madinah Private Car — 620 km, Door to Door",
    "riyadh-to-yanbu": "Riyadh to Yanbu Private Car — 1,060 km via Madinah",
    "riyadh-to-najran": "Riyadh to Najran Private Car — 960 km, Door to Door",
    "makkah-to-abha": "Makkah to Abha Private Car — 620 km After Umrah",
    "jubail-to-riyadh": "Jubail to Riyadh & Riyadh to Jubail Taxi — 460 km Private Car",
    // 2026-12-14: top query is "dammam to riyadh taxi price one way" (pos ~9, 0 clicks); route page ranks ~16 for "dammam to riyadh taxi".
    "dammam-to-riyadh": "Dammam to Riyadh Taxi — One Way, 410 km, Private Car",
    "alkhobar-to-riyadh": "Al Khobar to Riyadh Taxi | Private Car with Driver",
    "dammam-to-makkah": "Dammam to Makkah Taxi | Private Car with Driver",
    "jeddah-to-kaec": "Jeddah to KAEC Taxi — Distance, Fare & Price",
    "riyadh-to-alula": "Riyadh to AlUla Taxi — Distance, Fare & Price",
    "madinah-to-alula": "Madinah to AlUla Taxi — Distance, Fare & Price",
    "dammam-to-doha": "Taxi Dammam to Doha, Qatar — Cross-Border Fare, Distance & Booking",
    "manama-to-dammam": "Taxi Bahrain to Dammam — Causeway Fare, Distance & Booking",
    "manama-to-alkhobar": "Taxi Bahrain to Al Khobar — King Fahd Causeway Fare & Booking",
    "manama-to-riyadh": "Taxi Bahrain to Riyadh — Cross-Border Fare, Distance & Booking",
    "alkhobar-to-manama": "Taxi Al Khobar to Bahrain — King Fahd Causeway Fare & Booking",
    "doha-to-dammam": "Taxi Doha, Qatar to Dammam — Salwa Border Fare & Booking",
    "doha-to-riyadh": "Taxi Doha, Qatar to Riyadh — Cross-Border Fare & Booking",
    // 2026-12-13 owner-approved QW1-D / QW1-B (seo/PROPOSAL-INDEXING-KUWAIT-2026-12-13.md).
    // Were "Taxi Kuwait to Dammam — Khafji Border Fare, Distance & Booking" (2.8% CTR, pos 10.5)
    // and "Kuwait to Riyadh Taxi — Private Cross-Border Car & Chauffeur" (2.6% CTR, pos 10.1).
    "kuwait-to-dammam": "Kuwait to Dammam by Road — 436 km Private Taxi via Khafji",
    "kuwait-to-riyadh": "Kuwait to Riyadh by Car — Private Taxi with Driver, 650 km",
    "alahsa-to-doha": "Taxi Al Ahsa to Doha, Qatar — Shortest Salwa Border Route",
    "jeddah-to-makkah": "Jeddah to Makkah (Mecca) Taxi Service — Fare on WhatsApp",
    "madinah-to-jeddah-airport": "Taxi Madinah to Jeddah Airport — Fare Confirmed on WhatsApp",
    "jeddah-to-madinah": "Taxi Jeddah to Madinah (Madina) — Fare Confirmed on WhatsApp",
    "madinah-airport-to-city": "Madinah Airport Taxi & Car Service — Fare on WhatsApp",
    "riyadh-to-dubai": "Riyadh to Dubai Taxi — Private Car with Driver, 990 km",
    "dubai-to-riyadh": "Private Car with Driver — Dubai to Riyadh — Fare on WhatsApp",
    "jeddah-airport-to-swissotel-makkah": "Jeddah Airport to Swissotel Makkah Taxi — Fare & Booking",
    "red-sea-airport-to-neom": "Red Sea Airport (RSI) to NEOM Taxi — Fare & Transfer",
    "dammam-to-abudhabi": "Dammam to Abu Dhabi by Road — Private Car with Driver, 750 km",
    "jeddah-to-abudhabi": "Jeddah to Abu Dhabi by Road — 1,750 km Private Car Transfer",
    "riyadh-to-kuwait": "Riyadh to Kuwait Taxi — Private Cross-Border Car & Chauffeur",
    "dammam-to-dubai": "Taxi Dammam to Dubai, UAE — Cross-Border Fare, Distance & Booking",
    "aqaba-to-tabuk": "Taxi Aqaba, Jordan to Tabuk — Cross-Border Fare, Distance & Booking",
    "neom-to-aqaba": "Taxi NEOM to Aqaba, Jordan — Cross-Border Fare, Distance & Booking",
    "aqaba-to-neom": "Taxi Aqaba, Jordan to NEOM — Cross-Border Fare, Distance & Booking",
    "tabuk-to-amman": "Tabuk to Amman Private Transfer, Jordan — Fare, Distance & Booking",
    "amman-to-madinah": "Amman to Madinah Private Transfer — Fare, Distance & Booking",
    "amman-to-tabuk": "Amman to Tabuk Private Transfer — Fare, Distance & Booking",
    "amman-to-neom": "Amman to NEOM Private Transfer — Fare, Distance & Booking",
    "amman-to-alula": "Amman to AlUla Private Transfer — Fare, Distance & Booking",
    "alula-to-aqaba": "AlUla to Aqaba Private Transfer, Jordan — Fare, Distance & Booking",
    "tabuk-to-petra": "Tabuk to Petra Private Transfer, Jordan — Fare, Distance & Booking",
    "tabuk-to-wadi-rum": "Tabuk to Wadi Rum Private Transfer, Jordan — Fare, Distance & Booking",
    "neom-to-amman": "NEOM to Amman Private Transfer, Jordan — Fare, Distance & Booking",
    "alula-to-amman": "AlUla to Amman Private Transfer, Jordan — Fare, Distance & Booking",
    "medinah-to-amman": "Madinah to Amman Private Transfer, Jordan — Fare, Distance & Booking",
    // 2026-11-13 (Batch 3): madinah-to-jeddah GSC 3mo pos 70 (not protected). Aligns with the
    // Makkah-cluster "Taxi & Private Transfer | Fixed Fare" pattern.
    // (jeddah-to-madinah title deliberately NOT changed: existing GSC-phrased override above is
    // already climbing, pos 58 -> 33 in 28d.)
    "madinah-to-jeddah": "Madinah to Jeddah Taxi & Private Transfer | Fixed Fare",
  };
  const mkMeta = MAKKAH_ROUTE_META[slug];
  const title = mkMeta?.title ?? TITLE_OVERRIDES[slug] ?? (routeLabel.length > 55 ? routeLabel : `${routeLabel} | Taxi Saudi Arabia`);
  const priceBlurb = "Fare confirmed on WhatsApp";

  // Per-slug description overrides — same CTR-fix rationale as TITLE_OVERRIDES,
  // for pages with confirmed impressions/position but zero clicks.
  const DESCRIPTION_OVERRIDES: Record<string, string> = {
    // 2026-11-14: generic template snippet replaced (titles untouched — both rank pos ~7). Figures from routes.ts.
    "jeddah-to-riyadh": "Private car with driver from Jeddah to Riyadh — about 950 km, roughly 9 hours, door to door with rest and prayer stops. Sedan, SUV or van; one fare agreed on WhatsApp before booking.",
    // 2026-12-14: answers the distance searches first (figures from routes.ts / page TL;DR).
    "madinah-to-tabuk": "Madinah to Tabuk is about 620 km, roughly 5.5 hours by road on the northern highway. Private car door to door, rest stops included, fixed fare on WhatsApp.",
    "jeddah-to-abha": "Private car with driver from Jeddah or JED airport to Abha and Khamis Mushait — about 690 km, 7–8 hours into the Asir highlands. One fixed fare agreed on WhatsApp before booking.",
    // 2026-11-28 CTR pass (seo/CTR-BATCH-2026-11-28.md): description only; title/H1 unchanged.
    "riyadh-to-al-qassim-airport": "Riyadh to Al Qassim Airport (ELQ): about 375 km, around 3 hours 36 minutes. Private car timed to your flight — sedan, SUV or van, one fixed fare, 24/7.",
    "jubail-to-dammam-airport": "Jubail to Dammam Airport (DMM): about 90 km, roughly 1 hour 5 minutes. Pickup from your home, hotel or site gate in Jubail, fixed fare, 24/7.",
    "alula-to-madinah": "Private car from AlUla to Madinah — about 330 km, roughly 3 hours, to your hotel or Madinah Airport. One fixed fare agreed on WhatsApp before booking.",
    "alula-to-riyadh": "Private car from AlUla to Riyadh — about 1,050 km, a full day on the road, door to door with rest and prayer stops. Fare agreed before booking.",
    "alula-to-jeddah": "Private car from AlUla to Jeddah — about 700 km, to your hotel or JED airport. One fixed fare agreed on WhatsApp before booking.",
    "amaala-to-alula": "Private transfer from your AMAALA resort to AlUla — a long planned leg between two separate destinations. Fare agreed before booking.",
    "alula-to-amaala": "Private transfer from AlUla to AMAALA or Red Sea Airport — a planned leg between two separate destinations. Fare agreed before booking.",
    "neom-to-alula": "Private transfer from NEOM to AlUla — about 400 km across north-west Saudi Arabia, door to door. Fare agreed on WhatsApp before booking.",
    "alula-to-neom": "Private transfer from AlUla to NEOM — about 400 km, to NEOM Bay Airport, Sharma, Magna or Oxagon. Fare agreed before booking.",
    "red-sea-airport-to-alula": "Private transfer from Red Sea International Airport (RSI) or a Red Sea resort to your AlUla hotel — about 260 km, door to door. Fare agreed before booking; we track your flight.",
    "alula-to-red-sea-airport": "Private transfer from your AlUla hotel to Red Sea International Airport (RSI) or a Red Sea resort — about 260 km, pickup worked back from your flight. Fare agreed first.",
    "dammam-airport-to-bahrain": "Dammam Airport to Bahrain taxi — private car from King Fahd International Airport (DMM) over the causeway to your Bahrain hotel, ~105 km. Toll included.",
    "bahrain-to-dammam-airport": "Bahrain to Dammam Airport taxi — private car over the King Fahd Causeway to DMM departures, ~105 km, timed for check-in. Causeway toll included.",
    "riyadh-to-taif": "Private car from Riyadh to Taif — about 785 km on Highway 40, roughly 8 hours, door to door with rest stops. One fixed fare agreed on WhatsApp before booking.",
    "riyadh-to-dammam": "Private Riyadh to Dammam transfer by sedan, SUV or van. Fixed fare agreed on WhatsApp before booking. Free cancellation up to 24 hours before pickup.",
    "riyadh-to-abha": "Riyadh to Abha by private car: about 950 km, 8 hours of driving plus stops. Door to door to Abha, Khamis Mushait or Al Soudah. Fixed fare on WhatsApp.",
    "riyadh-to-albaha": "Riyadh to Al Baha by private car: about 900 km, 10–11 hours of driving plus stops. Door to door to Al Baha city or region towns. Fixed fare on WhatsApp.",
    "riyadh-to-hafar-al-batin": "Riyadh to Hafar Al Batin by private car: about 505 km, roughly 6 hours. One way or return, door to door, sedan or GMC. Fixed fare on WhatsApp.",
    "riyadh-to-arar": "Riyadh to Arar by private car: about 1,060 km, a full day on the road with rest and prayer stops. Door to door, one fixed fare on WhatsApp.",
    "riyadh-to-sakaka": "Riyadh to Sakaka and Al Jouf by private car: about 870 km, a full day on the road. Door to door to Sakaka or Dumat Al Jandal. Fixed fare on WhatsApp.",
    "riyadh-to-alkharj": "Riyadh to Al Kharj by private car: about 100 km, around 1 hr 15–1 hr 30. One way or a same-day return, sedan or GMC. Fixed fare on WhatsApp.",
    "riyadh-to-muscat": "Riyadh to Muscat, Oman by private car: about 1,300 km via the Empty Quarter crossing. Border fees included, door to door, fixed fare on WhatsApp.",
    "dammam-to-jubail": "Dammam to Jubail taxi: private car from Dammam, Khobar or Dhahran to Jubail City or Industrial City. About 95 km, 1 hour. Fixed fare on WhatsApp.",
    "jubail-to-dammam": "Jubail to Dammam taxi: private car from your Jubail home, camp or site gate to Dammam, Khobar or Dhahran. About 95 km, 1 hour. Fare on WhatsApp.",
    "dammam-to-madinah": "Dammam to Madinah by private car: about 1,230 km, 11–12 hours of driving. Door to door from Dammam or Khobar to your Madinah hotel. Fixed fare on WhatsApp.",
    "jeddah-to-albaha": "Jeddah to Al Baha by private car: about 390 km, 4 to 5 hours up to Al Baha, Baljurashi or Al Mandaq, with stops on request. One fixed fare on WhatsApp.",
    "jeddah-to-rabigh": "Jeddah to Rabigh by private car: about 160 km, under 2 hours, with stops at Thuwal or KAEC and same-day returns. One fixed fare on WhatsApp.",
    "jeddah-to-hail": "Jeddah to Hail by private car: about 835 km, around 8 hours of driving, in one day or two. Family SUVs and vans. One fixed fare on WhatsApp.",
    "jeddah-to-najran": "Jeddah to Najran by private car: roughly 850–900 km, 9 to 10 hours of driving, or two days with a night in Abha. One fixed fare on WhatsApp.",
    "dammam-to-abha": "Dammam to Abha by private car: about 1,350 km to Abha, Khamis Mushait or Al Soudah, with stops planned with you. One fixed fare on WhatsApp.",
    "dammam-to-taif": "Dammam to Taif by private car: about 1,200 km, 11–12 hours of driving, door to door to Taif, Al Hada or Al Shafa. Fixed fare on WhatsApp.",
    "dammam-to-tabuk": "Dammam to Tabuk by private car: about 1,630 km, usually two days with an overnight stop. Door to door for families and luggage. Fare on WhatsApp.",
    "dammam-to-hafar-al-batin": "Dammam to Hafar Al Batin taxi: private car, about 485 km, 5.5–6 hours, one way or return, door to door. Fixed fare on WhatsApp.",
    "buraydah-to-riyadh": "Buraydah to Riyadh private car from Buraydah, Unaizah or Qassim airport: about 350 km, 3 hours 10 minutes. One way or same-day return, fixed fare on WhatsApp.",
    "dammam-to-alahsa": "Dammam to Al Ahsa private car from Dammam, Al Khobar or DMM airport to Hofuf and Mubarraz: about 155 km, 1 hour 45 minutes. Fixed fare on WhatsApp.",
    "abha-to-riyadh": "Abha to Riyadh private car from Abha, Khamis Mushait or Al Soudah: about 950 km, 8 hours of driving plus stops. Door to door, fixed fare on WhatsApp.",
    "riyadh-to-tabuk": "Riyadh to Tabuk private car with driver: about 1,300 to 1,350 km, 11 to 13 hours of driving, overnight stop on request. Fixed fare on WhatsApp, 24/7.",
    "riyadh-to-jazan": "Riyadh to Jazan private car with driver: about 1,110 km via Bisha and Abha, around 11.5 hours of driving, overnight stop on request. Fixed fare on WhatsApp.",
    "jeddah-to-tabuk": "Jeddah to Tabuk private car from your Jeddah address or JED airport: about 975 km, around 13 hours, overnight stop on request. Fixed fare on WhatsApp.",
    "hail-to-riyadh": "Hail to Riyadh private car with driver: about 600 km, roughly 5.5 hours, to your Riyadh address or King Khalid Airport. Fixed fare on WhatsApp, 24/7.",
    "alahsa-to-riyadh": "Al Ahsa to Riyadh private car from Hofuf or Mubarraz: about 330 km, roughly 3 hours. One way or same-day return, fixed fare on WhatsApp.",
    "taif-to-jeddah": "Taif to Jeddah private car from Taif, Al Hada or Al Shafa: about 170 km, around 2 hours, to your Jeddah address or JED airport. Fixed fare on WhatsApp.",
    "tabuk-to-madinah": "Tabuk to Madinah private car with driver: about 620 km, roughly 5.5 hours, to your Madinah hotel or MED airport. Fixed fare on WhatsApp, 24/7.",
    "riyadh-to-yanbu": "Riyadh to Yanbu private car with driver: about 1,060 km via Madinah, around 9 to 10 hours of driving, stops on request. Fixed fare on WhatsApp, 24/7.",
    "riyadh-to-najran": "Riyadh to Najran private car with driver via Wadi Al Dawasir: about 950 to 980 km, 9 to 10 hours of driving. Door to door, fixed fare on WhatsApp.",
    "makkah-to-abha": "Makkah to Abha private car from your Makkah hotel: about 610 to 630 km, 7 to 8 hours, to Abha, Khamis Mushait or Al Soudah. Fixed fare on WhatsApp.",
    "jubail-to-riyadh": "Jubail to Riyadh taxi, and Riyadh to Jubail: private car between your camp, hotel or site gate and Riyadh or RUH. About 460 km, 4–4.5 hours. Fare on WhatsApp.",
    "dammam-to-riyadh": "Dammam to Riyadh taxi, one way: ~410 km, about 4 hours, door to door from Dammam, Khobar or Dhahran. Fixed fare on WhatsApp, free cancellation up to 24 hours.",
    "alkhobar-to-riyadh": "Al Khobar to Riyadh taxi — about 400 km, roughly 3 hr 40 min, from your Khobar address to Riyadh or RUH airport. Fixed fare confirmed on WhatsApp before booking.",
    "dammam-to-makkah": "Dammam to Makkah private car — about 1,280 km, around 12 hours, from Dammam, Khobar or Dhahran to your Makkah hotel. Fixed fare on WhatsApp; Miqat stop planned.",
    "jeddah-to-kaec": "Jeddah to KAEC (King Abdullah Economic City) taxi — 120 km, about 1 hr 20 min. Get your exact fare confirmed on WhatsApp before booking. Corporate sedans, 24/7.",
    // 2026-11-13 (Batch 5): had a bespoke title but generic description (pos 8.7, 1.8% CTR). 375 km / 3h35 from routes.ts.
    // 2026-12-13 QW1 (Kuwait CTR pass): descriptions for jubail/kuwait-to-dammam/kuwait-to-riyadh/
    // riyadh-to-kuwait mirror GSC "by road / by car / distance by road" queries. km + drive time from
    // routes.ts (375/215, 436/250, 650/390). riyadh-to-kuwait title deliberately unchanged (5.2% CTR).
    "jubail-to-kuwait": "Jubail to Kuwait City by road — about 375 km, roughly 3 h 35 min plus border time via Al Khafji–Nuwaiseeb. Private car, fixed fare, border fees included.",
    // 2026-11-13 (Batch 4): description-only (title protected, pos 13). Distances/times from lib/data/routes.ts.
    "riyadh-to-alula": "Private car from Riyadh to AlUla — about 1,050 km, roughly 10 hours, door to door with rest and prayer stops. One fare agreed on WhatsApp before booking.",
    "riyadh-to-makkah": "Private car from Riyadh to Makkah — about 870 km, roughly 8 hours, door to door with rest and prayer stops. Sedan, SUV or van, one fare agreed before booking.",
    "riyadh-to-madinah": "Private car from Riyadh to Madinah — about 840 km, roughly 7.5 hours, to your hotel with rest and prayer stops. Sedan, SUV or van, fare agreed before booking.",
    "madinah-to-alula": "Madinah to AlUla taxi — 330 km, about 3 hours. Get your exact fare confirmed on WhatsApp before booking. Heritage transfer, rest stops included.",
    // 2026-11-13: description-only (titles untouched, rule 3). Was generic template copy.
    "jeddah-to-alula": "Private car from Jeddah or JED airport to your AlUla hotel — about 700 km, roughly 6 hours 40 minutes, door to door with rest and prayer stops. One fare agreed on WhatsApp before booking.",
    "alula-airport-to-resorts": "Private transfer from AlUla International Airport (ULH) to your resort — about 30 km. We track your flight, meet & greet at arrivals, fare agreed before you travel.",
    // 2026-11-13 (Batch 3): generic template descriptions replaced; 420 km / ~4 h from lib/data/routes.ts.
    "jeddah-to-madinah": "Private car from Jeddah to Madinah, hotel to hotel — about 420 km, roughly 4 hours. Prayer and rest stops on request, one fare for the whole car, agreed before booking.",
    "madinah-to-jeddah": "Private car from Madinah to Jeddah, hotel to hotel or to the airport — about 420 km, roughly 4 hours. Luggage-ready vehicles, stops on request, fare agreed before booking.",
    // Banyan Tree AlUla named as a destination only (venues.md: no partnership). 35 km / 35 min from routes.ts.
    "alula-airport-to-banyan-tree": "Private transfer from AlUla Airport (ULH) to Banyan Tree AlUla in Ashar Valley — about 35 km, 35 minutes. We track your flight, meet & greet at arrivals, fare agreed before you travel.",
    "jeddah-airport-to-swissotel-makkah": "Taxi from Jeddah Airport (JED) to Swissotel Al Maqam Makkah — ~80 km, about 1 hour. Meet & greet, prayer and rest stops on request, fare confirmed on WhatsApp. 24/7.",
    "red-sea-airport-to-neom": "Taxi from Red Sea International Airport (RSI) to NEOM — private transfer, meet & greet, professional drivers. Fare confirmed on WhatsApp before booking. 24/7.",
    // 2026-12-14: names "by road" and the drive time now this page also answers the retired guide's searches.
    "riyadh-to-dubai": "Riyadh to Dubai by road with a private driver: ~990 km, about 9 hours plus the Al Batha–Ghuwaifat border. Fixed fare, border fees included, door to door.",
    "dubai-to-riyadh": "Private car with driver, Dubai (UAE) to Riyadh — ~990 km via Ghuwaifat–Al Batha, door to door. Fixed fare in writing, border fees included, 24/7.",
    "manama-to-dammam": "Bahrain to Dammam private car via the King Fahd Causeway — ~70 km, about 1 hr, to your home, hotel or the train station. Causeway toll included.",
    "manama-to-alkhobar": "Bahrain to Al Khobar private car across the King Fahd Causeway — ~50 km, about 50 min. Ideal weekend return. Causeway toll included, 24/7.",
    "manama-to-riyadh": "Bahrain to Riyadh private car — ~450 km via the King Fahd Causeway, to your Riyadh address or RUH airport. Causeway toll included, 24/7.",
    "alkhobar-to-manama": "Al Khobar to Bahrain private car across the King Fahd Causeway — ~50 km, about 50 min. Pickups in Khobar & Dhahran. Causeway toll included, 24/7.",
    "doha-to-dammam": "Doha to Dammam private car via Abu Samra and Salwa — ~400 km, home, compound or DMM airport drop-off. Fixed fare, border fees included.",
    "doha-to-riyadh": "Doha to Riyadh private car via Abu Samra and Salwa — ~580 km, door to door or to RUH airport. Fixed fare in writing, border fees included.",
    "kuwait-to-dammam": "Kuwait to Dammam distance by road: about 436 km, roughly 4 h 10 min plus border time via Nuwaiseeb–Al Khafji. Private car to Dammam, Khobar or DMM, fixed fare.",
    "kuwait-to-riyadh": "Kuwait to Riyadh by car with a private driver — about 650 km, around 6½ hours plus border time, to KAFD, Olaya or RUH. Border fees included.",
    // 2026-11-16 (approved): distance-led — GSC 3mo "al ahsa to qatar distance" 109 impr pos 7.7, 0 clicks; page CTR 2.6%.
    "alahsa-to-doha": "Al Ahsa to Doha is about 265 km, around 3 hours by road via Salwa, the shortest Saudi road into Qatar. Private car, fixed fare, border fees included.",
    // 2026-11-16 (approved): these three used the generic fallback description.
    "doha-to-alahsa": "Doha to Al Ahsa (Hofuf) is about 265 km, around 3 hours by road via Abu Samra and Salwa. Private car with driver, fixed fare, border fees included.",
    "alkhobar-to-doha": "Private car with driver, Al Khobar to Doha (Qatar) — ~400 km via the Salwa border, door to door. Fixed fare in writing, border fees included, 24/7.",
    "dammam-airport-to-doha": "Private car from Dammam Airport (DMM) to Doha, Qatar — ~420 km via the Salwa border, meet & greet at arrivals. Fixed fare in writing, border fees included.",
    // 2026-11-18 (approved): distance-led — GSC 3mo "riyadh to abu dhabi by road" 309 impr pos 5.7, page CTR 3.4% vs riyadh-to-dubai 6.6%.
    "riyadh-to-abudhabi": "Riyadh to Abu Dhabi by road is about 850 km, around 8 hours via the Al Batha–Ghuwaifat border. Private car with driver, fixed fare, border fees included.",
    "dammam-to-abudhabi": "Private car with driver, Dammam to Abu Dhabi (UAE) — ~750 km via the Al Batha–Ghuwaifat border; Khobar & Dhahran pickups. Border fees included.",
    "jeddah-to-abudhabi": "Jeddah to Abu Dhabi by private car — ~1,750 km, best as a two-day trip; honest fly-vs-drive advice. Fixed fare, border fees included.",
    "riyadh-to-doha": "Private car with driver, Riyadh to Doha (Qatar) — ~580 km via Al Ahsa and the Salwa border. Fixed fare in writing, border fees included, 24/7.",
    // 2026-11-18 (approved): answers by-road/by-car + train intent — page CTR 2.8%, "riyadh to bahrain train" 263 impr.
    "riyadh-to-manama": "Riyadh to Bahrain by car is about 450 km, around 4.5 hours via the King Fahd Causeway, with no train change. Private car with driver, causeway toll included.",
    "dammam-to-kuwait": "Private car with driver, Dammam to Kuwait City — ~436 km along the coast via Al Khafji–Nuwaiseeb. Fixed fare in writing, border fees included.",
    "dammam-to-manama": "Private car with driver, Dammam to Manama (Bahrain) — ~70 km across the King Fahd Causeway, from home, hotel or the station. Causeway toll included, 24/7.",
    "dammam-to-doha": "Private car with driver, Dammam to Doha (Qatar) — ~400 km via Al Ahsa and the Salwa border. Fixed fare in writing, border fees included, 24/7.",
    "riyadh-to-kuwait": "Riyadh to Kuwait by road with a private driver — about 650 km, around 6½ hours plus border time via Al Khafji–Nuwaiseeb. Fixed fare, border fees included.",
    "dammam-to-dubai": "Private car with driver, Dammam to Dubai (UAE) — ~890 km via Al Batha–Ghuwaifat and past Abu Dhabi. Fixed fare in writing, border fees included.",
    "tabuk-to-aqaba": "Private transfer, Tabuk to Aqaba, Jordan — ~270 km via Haql and the Al Durrah crossing. Fixed fare in writing, border fees included, 24/7.",
    "aqaba-to-tabuk": "Private transfer, Aqaba, Jordan to Tabuk — ~270 km via the Al Durrah crossing and Haql. Fixed fare in writing, border fees included, 24/7.",
    "neom-to-aqaba": "Private transfer, NEOM to Aqaba, Jordan — up the Gulf of Aqaba coast via Haql and Al Durrah (~235 km from Sharma). Fixed fare, border fees included.",
    "aqaba-to-neom": "Private transfer, Aqaba, Jordan to NEOM — via Al Durrah and the Saudi coast road (~235 km to Sharma). Fixed fare, border fees included, 24/7.",
    "tabuk-to-amman": "Private transfer, Tabuk to Amman — ~455 km via the Halat Ammar–Al Mudawwara crossing, Ma'an and the Desert Highway. Fixed fare, border fees included.",
    "amman-to-madinah": "Private transfer, Amman to Madinah — ~1,135 km via the Al Mudawwara–Halat Ammar crossing and Tabuk, best as a two-day trip. Fixed fare, border fees included.",
    "amman-to-tabuk": "Private transfer, Amman to Tabuk — ~455 km via the Desert Highway and the Al Mudawwara–Halat Ammar crossing. Fixed fare in writing, border fees included.",
    "amman-to-neom": "Private transfer, Amman to NEOM — ~550 km via Aqaba and the Durra–Al Durrah crossing, then the Red Sea coast road. Fixed fare, border fees included.",
    "amman-to-alula": "Private transfer, Amman to AlUla — ~895 km via the Al Mudawwara–Halat Ammar crossing and Tabuk, best over two days. Fixed fare, border fees included.",
    "alula-to-aqaba": "Private transfer, AlUla to Aqaba, Jordan — ~620 km via the Red Sea coast road, Haql and Al Durrah. Fixed fare in writing, border fees included.",
    "tabuk-to-petra": "Private transfer, Tabuk to Petra (Wadi Musa) — ~275 km via the Halat Ammar–Al Mudawwara crossing and Ma'an. Fixed fare, border fees included.",
    "tabuk-to-wadi-rum": "Private transfer, Tabuk to Wadi Rum — ~230 km via the Halat Ammar–Al Mudawwara crossing to the village or your camp's meeting point. Fixed fare.",
    "neom-to-amman": "Private transfer, NEOM to Amman — via Haql, Al Durrah, Aqaba and the Desert Highway (~550 km from Sharma). Fixed fare, border fees included.",
    "alula-to-amman": "Private transfer, AlUla to Amman — ~895 km via Tabuk and the Halat Ammar crossing; one long day or two with a Petra stop. Fixed fare, border fees included.",
    "medinah-to-amman": "Private transfer, Madinah to Amman — ~1,135 km via Tabuk and the Halat Ammar crossing, best as a two-day trip. Fixed fare, border fees included.",
  };

  return {
    title,
    description: mkMeta?.description ?? DESCRIPTION_OVERRIDES[slug] ?? `Private transfer from ${route.fromCity} to ${route.toCity} — ${route.distance} km, approx ${approxDrive(route.duration)}. ${priceBlurb}, 24/7, professional drivers, no surge.`.slice(0, 160),
    alternates: {
      canonical: `https://taxisaudiarabia.com/routes/${slug}`,
      ...(AR_ROUTE_SLUGS.includes(slug)
        ? {
            languages: {
              en: `https://taxisaudiarabia.com/routes/${slug}`,
              ar: `https://taxisaudiarabia.com/ar/routes/${slug}`,
              "x-default": `https://taxisaudiarabia.com/routes/${slug}`,
            },
          }
        : {}),
    },
    openGraph: {
      title: mkMeta?.title ?? `Taxi from ${route.fromCity} to ${route.toCity}`,
      description: mkMeta?.description ?? (route.description || `Book a taxi from ${route.fromCity} to ${route.toCity} with a clear price confirmed on WhatsApp. No surge, no hidden fees.`),
      type: "website",
      url: `https://taxisaudiarabia.com/routes/${slug}`,
      images: DEFAULT_OG_IMAGES,
    },
    // Explicit twitter card so twitter.title uses THIS page's title instead of
    // falling back to the site-wide default (G1 template fix — applies to every
    // route, pure improvement, no visible/SERP title changed).
    twitter: {
      card: "summary_large_image",
      title,
      description: mkMeta?.description ?? DESCRIPTION_OVERRIDES[slug] ?? `Private transfer from ${route.fromCity} to ${route.toCity} — fare confirmed on WhatsApp, 24/7.`,
    },
  };
}

// Format a duration in minutes as "3h 30m" / "4h" / "45m". Uses floor for the
// hour part so half-hour routes (e.g. 210 min) are not double-counted the way
// Math.round(min/60) + (min%60) previously produced ("4h 30m" for 3.5 hrs).
// Meta-description drive time. The old Math.round(min / 60) + "h" printed
// "approx 0h" for any transfer under 30 min (e.g. Dhahran -> Dammam Airport).
function approxDrive(totalMinutes: number): string {
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return m ? `${h}h ${m} min` : `${h}h`;
}

function formatDuration(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
}

export default async function RouteDetailsPage({ params }: PageProps) {
  const { slug } = await params;
  // Bespoke cross-border pages (Jordan cluster first, 2026-10-03) render their
  // own unique layout + content from lib/data/cross-border-route-pages.ts.
  const bespoke = CROSS_BORDER_ROUTE_PAGES[slug];
  if (bespoke) return <CrossBorderRoutePage data={bespoke} />;
  const rsiPage = RSI_ROUTE_PAGES[slug];
  if (rsiPage) return <RedSeaRoutePage data={rsiPage} />;
  const southPage = SOUTHERN_ROUTE_PAGES[slug] ?? JEDDAH_INTERCITY_ROUTE_PAGES[slug] ?? TAIF_ROUTE_PAGES[slug];
  if (southPage) return <SouthernRoutePage data={southPage} beforeRelated={TAIF_ROUTE_PAGES[slug] ? <TaifRouteLinks slug={slug} /> : undefined} />;
  let route: Awaited<ReturnType<typeof db.route.findUnique>> = null;
  try {
    route = await db.route.findUnique({ where: { slug } });
  } catch (error) {
    console.error(`❌ Route page fetch failed for ${slug}. Falling back to static ROUTES_DATA — next revalidate will retry.`, error);
  }

  if (!route) route = staticRouteFallback(slug);
  if (!route) {
    notFound();
  }

  // Route-specific content (TLDR + bespoke FAQs) for priority corridors;
  // falls back to generic FAQs for all other routes.
  const mkContent = MAKKAH_ROUTE_CONTENT[slug];
  const content = mkContent ?? ROUTE_CONTENT[slug];
  const isMk = MAKKAH_CLUSTER_ROUTE_SLUGS.includes(slug);
  const isMd = MADINAH_CLUSTER_ROUTE_SLUGS.includes(slug);
  const airportIntent = slug === "riyadh-to-dammam" ? airportView(slug, "en") : undefined;
  const faqs = withPriceFaq(slug, [...(content?.faqs ?? DEFAULT_FAQS), ...(airportIntent?.faqs ?? [])], `${route.fromCity} to ${route.toCity}`);

  const distanceGuide = DISTANCE_GUIDES.find((d) => d.routeSlug === slug);

  const vehicles = [
    { name: "Executive Sedan", note: "Toyota Camry / Ford Taurus — executive sedan", key: "SEDAN", pax: 3, luggage: 2, img: "/fleet/toyota-camry.webp" },
    { name: "Family SUV", note: "GMC Yukon XL / Cadillac Escalade — spacious & premium", key: "SUV", pax: fleetCapacity("gmc-yukon-xl").passengers, luggage: fleetCapacity("gmc-yukon-xl").luggage, img: "/fleet/gmc-yukon-xl.webp" },
    { name: "Luxury VIP", note: "Mercedes S-Class / Lexus — subject to route", key: "LUXURY", pax: 3, luggage: 3, img: "/fleet/mercedes-s-class.webp" },
    { name: "Group Van", note: "Hyundai Staria — comfortable for groups", key: "VAN", pax: 7, luggage: 7, img: "/fleet/hyundai-staria.webp" },
  ];

  // Schema Markup
  const schemaMarkup = {
    "@context": "https://schema.org",
    "@type": "TouristTrip",
    "name": `${route.fromCity} to ${route.toCity} Transfer`,
    "description": route.description,
    "provider": { "@id": SITE.businessId },
    "itinerary": {
      "@type": "ItemList",
      "itemListElement": [
        {
          "@type": "ListItem",
          "position": 1,
          "item": {
            "@type": "TouristAttraction",
            "name": route.fromCity
          }
        },
        {
          "@type": "ListItem",
          "position": 2,
          "item": {
            "@type": "TouristAttraction",
            "name": route.toCity
          }
        }
      ]
    },
  };

  // Google Static Maps integration (Placeholder logic using standard maps URL if no key)
  const mapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY;
  const mapUrl = mapsApiKey
    ? `https://maps.googleapis.com/maps/api/staticmap?size=800x400&path=color:0x16A34A|weight:4|${encodeURIComponent(route.fromCity)}|${encodeURIComponent(route.toCity)}&markers=color:black|label:A|${encodeURIComponent(route.fromCity)}&markers=color:black|label:B|${encodeURIComponent(route.toCity)}&key=${mapsApiKey}`
    : `/routes/map-abstract.webp`; // Fallback beautiful map abstract

  // Real vehicle photo for the hero panel, picked by trip type so the image
  // matches the journey — airport meet & greet, long-haul highway, or city sedan.
  // Abu Dhabi corridor gets a dedicated Corniche shot instead of the generic highway photo.
  const heroCar = slug.includes("abudhabi")
    ? "/routes/abudhabi-corniche-executive-suv-transfer.webp"
    : slug.includes("airport")
      ? "/gallery/airport-meet.webp"
      : route.distance >= 250
        ? "/gallery/highway-travel.webp"
        : "/gallery/vip-sedan.webp";

  // Routes that get the full lead-conversion pass (on-page form + easy
  // structured prefills + mobile sticky CTA). Add a slug here to switch a route
  // to the enhanced treatment; every other route keeps its existing behaviour.
  // Every route page gets the form; before 2026-11-25 routes without a config
  // entry only had WhatsApp buttons and captured no lead.
  const leadForm = LEAD_FORM_CONFIG[slug] ?? {
    heading: `Get a ${route.fromCity} to ${route.toCity} quote`,
    blurb: "Send your date, pickup address, passengers and luggage. We confirm one fare for the whole vehicle on WhatsApp before you book.",
    pickup: route.fromCity,
    dropoff: route.toCity,
  };
  const corporate = CORPORATE_CONFIG[slug];
  const umrahGroup = UMRAH_GROUP_CONFIG[slug];
  // Cross-border corridor (lib/data/cross-border.ts) — drives the hub link,
  // breadcrumb, border block and the route-specific WhatsApp prefill.
  const corridor = getCorridorForRoute(slug);

  // Easy-to-fill, structured WhatsApp prefill for the hero button. Kept short
  // (3 fields) so a client can complete it in seconds. Only enhanced routes get
  // it; all others keep their existing one-line prefill. Premium "private
  // transfer" framing, not a cheap street-taxi tone.
  const heroWaText = corridor
    ? crossBorderWhatsAppText(route.fromCity, route.toCity, corridor)
    : leadForm
    ? `Salam! I'd like a private transfer — ${route.fromCity} to ${route.toCity}.\n• Date & time: \n• Passengers: \n• Vehicle (Sedan / SUV / Van): `
    : `Salam! I want to book a private transfer from ${route.fromCity} to ${route.toCity}.`;

  return (
    <div className="min-h-screen bg-[#FAFAF7] text-[#1C1C1C] pb-24">
      {/* Inject Schema Markup */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaMarkup) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema(faqs)) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbSchema(
              corridor
                ? [
                    { name: "Home", href: "/" },
                    { name: "Border Crossings", href: "/services/border-crossings" },
                    { name: corridor.pairLabel.replace("↔", "–"), href: `/cross-border/${corridor.slug}` },
                    { name: `${route.fromCity} to ${route.toCity}`, href: `/routes/${slug}` },
                  ]
                : [
                    { name: "Home", href: "/" },
                    { name: "Routes", href: "/routes" },
                    { name: `${route.fromCity} to ${route.toCity}`, href: `/routes/${slug}` },
                  ]
            )
          ),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(speakableSchema({ path: `/routes/${slug}` })) }}
      />

      {/* ─── HERO & MAP ───────────────────────────────────────────── */}
      <section className="relative pt-24 pb-12 overflow-hidden border-b border-[#C9A84C]/10">
        <div className="absolute inset-0 z-0 opacity-30">
          <Image src={mapUrl} alt={`Map route from ${route.fromCity} to ${route.toCity}`} fill sizes="100vw" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#FAFAF7] via-[#FAFAF7]/50 to-[#FAFAF7]/15" />
        </div>

        <div className="section-container relative z-10 max-w-5xl">
          {/* Breadcrumbs */}
          <div className="flex items-center gap-2 text-[0.65rem] font-bold uppercase tracking-wider text-[#6B7280] mb-8">
            <Link href="/" className="hover:text-[#16A34A] transition-colors">Home</Link>
            <ChevronRight className="h-3 w-3" />
            {corridor ? (
              <>
                <Link href="/services/border-crossings" className="hover:text-[#16A34A] transition-colors">Border Crossings</Link>
                <ChevronRight className="h-3 w-3" />
                <Link href={`/cross-border/${corridor.slug}`} className="hover:text-[#16A34A] transition-colors">{corridor.pairLabel.replace("↔", "–")}</Link>
              </>
            ) : (
              <Link href="/routes" className="hover:text-[#16A34A] transition-colors">Routes</Link>
            )}
            <ChevronRight className="h-3 w-3" />
            <span className="text-[#16A34A]">{route.fromCity} to {route.toCity}</span>
          </div>

          {slug === "jeddah-airport-to-makkah" ? (
            <div className="premium-dark-section bg-gradient-to-br from-[#16A34A] via-[#15803D] to-[#116B32] rounded-3xl p-8 sm:p-10 text-white shadow-2xl border border-[#C9A84C]/25 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-96 h-96 bg-[#C9A84C]/10 rounded-full blur-3xl pointer-events-none" />
              <div className="relative z-10 max-w-3xl space-y-6">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C9A84C]/20 border border-[#C9A84C]/40 px-3.5 py-1 text-[0.65rem] font-bold uppercase tracking-widest text-[#FACC15]">
                    <Plane className="h-3.5 w-3.5 text-[#FACC15]" />
                    JED Airport Transfer
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 backdrop-blur-sm border border-white/15 px-3.5 py-1 text-[0.65rem] font-bold uppercase tracking-widest text-white/90">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" />
                    Pilgrim-Friendly · Prayer & Rest Stops
                  </span>
                </div>

                <h1 className="font-heading text-3xl sm:text-4xl md:text-5xl font-extrabold leading-tight tracking-tight text-white">
                  Taxi from Jeddah Airport <span className="text-[#FACC15]">to</span> Makkah
                </h1>

                <p className="text-sm sm:text-base text-white/85 leading-relaxed font-normal">
                  Private transfer &amp; chauffeur service from King Abdulaziz International Airport (JED) directly to your hotel near Masjid al-Haram. 24/7 flight tracking with meet &amp; greet included.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md rounded-xl px-4 py-2 border border-white/15 text-xs font-semibold">
                    <MapPin className="h-4 w-4 text-[#FACC15]" />
                    <span>~80 km</span>
                  </div>
                  <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md rounded-xl px-4 py-2 border border-white/15 text-xs font-semibold">
                    <Clock className="h-4 w-4 text-[#FACC15]" />
                    <span>~1 hour</span>
                  </div>
                  <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md rounded-xl px-4 py-2 border border-white/15 text-xs font-semibold">
                    <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                    <span>Fare on WhatsApp</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-3">
                  <Link
                    href={`/book?pickup=${encodeURIComponent(route.fromCity)}&dropoff=${encodeURIComponent(route.toCity)}`}
                    className="btn btn-accent btn-lg"
                  >
                    <span>Book Now</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>

                  <a
                    href={`https://wa.me/${contactConfig.whatsappNumber}?text=${encodeURIComponent(
                      `Salam! I want to book a taxi from Jeddah Airport to Makkah.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-glass btn-lg"
                  >
                    <MessageSquare className="h-4 w-4 text-[#FACC15]" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              </div>
            </div>
          ) : slug === "makkah-to-madinah" ? (
            <div className="premium-dark-section bg-gradient-to-br from-[#16A34A] via-[#15803D] to-[#116B32] rounded-3xl p-8 sm:p-10 text-white shadow-2xl border border-[#C9A84C]/25 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-96 h-96 bg-[#C9A84C]/10 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute bottom-0 left-0 w-72 h-72 bg-[#16A34A]/8 rounded-full blur-3xl pointer-events-none" />
              <div className="relative z-10 max-w-3xl space-y-6">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C9A84C]/20 border border-[#C9A84C]/40 px-3.5 py-1 text-[0.65rem] font-bold uppercase tracking-widest text-[#FACC15]">
                    <Navigation className="h-3.5 w-3.5 text-[#FACC15]" />
                    Intercity Private Transfer
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 backdrop-blur-sm border border-white/15 px-3.5 py-1 text-[0.65rem] font-bold uppercase tracking-widest text-white/90">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" />
                    Clear Pricing · No Surge
                  </span>
                </div>

                <h1 className="font-heading text-3xl sm:text-4xl md:text-5xl font-extrabold leading-tight tracking-tight text-white">
                  Taxi from Makkah <span className="text-[#FACC15]">to</span> Madinah
                </h1>

                <p className="text-sm sm:text-base text-white/85 leading-relaxed font-normal">
                  Private intercity transfer between the two Holy Cities. Comfortable vehicles for families and luggage, with prayer and rest stops on the way.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md rounded-xl px-4 py-2 border border-white/15 text-xs font-semibold">
                    <MapPin className="h-4 w-4 text-[#FACC15]" />
                    <span>~430 km</span>
                  </div>
                  <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md rounded-xl px-4 py-2 border border-white/15 text-xs font-semibold">
                    <Clock className="h-4 w-4 text-[#FACC15]" />
                    <span>~4 hours</span>
                  </div>
                  <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md rounded-xl px-4 py-2 border border-white/15 text-xs font-semibold">
                    <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                    <span>Fare on WhatsApp</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-3">
                  <Link
                    href={`/book?pickup=${encodeURIComponent(route.fromCity)}&dropoff=${encodeURIComponent(route.toCity)}`}
                    className="btn btn-accent btn-lg"
                  >
                    <span>Book Now</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>

                  <a
                    href={`https://wa.me/${contactConfig.whatsappNumber}?text=${encodeURIComponent(
                      `Salam! I want to book a private transfer from Makkah to Madinah.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-glass btn-lg"
                  >
                    <MessageSquare className="h-4 w-4 text-[#FACC15]" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <div className="premium-dark-section relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#16A34A] via-[#15803D] to-[#116B32] p-8 sm:p-10 text-white shadow-2xl border border-[#C9A84C]/25">
              {/* Real vehicle photo, right side, fading into the green so the
                  car is clearly visible while the copy stays fully readable. */}
              <div className="absolute inset-y-0 right-0 hidden sm:block sm:w-3/5 pointer-events-none">
                <Image
                  src={heroCar}
                  alt={`Private transfer from ${route.fromCity} to ${route.toCity}`}
                  fill
                  priority
                  sizes="(max-width: 768px) 0vw, 60vw"
                  className="object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#16A34A] via-[#16A34A]/70 to-transparent" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#116B32]/70 via-transparent to-transparent" />
              </div>

              <div className="relative z-10 max-w-xl space-y-6">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C9A84C]/20 border border-[#C9A84C]/40 px-3.5 py-1 text-[0.65rem] font-bold uppercase tracking-widest text-[#FACC15]">
                    <Navigation className="h-3.5 w-3.5 text-[#FACC15]" />
                    {slug.includes("airport") ? "Airport Transfer" : "Private Transfer"}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 backdrop-blur-sm border border-white/15 px-3.5 py-1 text-[0.65rem] font-bold uppercase tracking-widest text-white/90">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#FACC15]" />
                    Clear Pricing · No Surge
                  </span>
                </div>

                <h1 className="font-heading text-3xl sm:text-4xl md:text-5xl font-extrabold leading-tight tracking-tight text-white">
                  {route.fromCity} <span className="text-[#FACC15]">to</span> {route.toCity}
                  {slug === "riyadh-to-dammam" || slug === "dammam-to-riyadh" || slug === "jubail-to-riyadh" || slug === "alkhobar-to-riyadh" || slug === "dammam-to-makkah" || slug === "kuwait-to-dammam" || slug === "kuwait-to-riyadh" || slug === "dammam-to-jubail" || slug === "jubail-to-dammam" || slug === "dammam-to-hafar-al-batin" ? " Taxi" : MAKKAH_ROUTE_META[slug] ? " Private Transfer" : ""}
                </h1>

                <p className="text-sm sm:text-base text-white/85 leading-relaxed font-normal max-w-lg">
                  {route.description}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md rounded-xl px-4 py-2 border border-white/15 text-xs font-semibold">
                    <MapPin className="h-4 w-4 text-[#FACC15]" />
                    <span>~{route.distance} km</span>
                  </div>
                  <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md rounded-xl px-4 py-2 border border-white/15 text-xs font-semibold">
                    <Clock className="h-4 w-4 text-[#FACC15]" />
                    <span>~{formatDuration(route.duration)}</span>
                  </div>
                  <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md rounded-xl px-4 py-2 border border-white/15 text-xs font-semibold">
                    <CheckCircle2 className="h-4 w-4 text-[#FACC15]" />
                    <span>Fare on WhatsApp</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-3">
                  <Link
                    href={`/book?pickup=${encodeURIComponent(route.fromCity)}&dropoff=${encodeURIComponent(route.toCity)}`}
                    className="btn btn-accent btn-lg"
                  >
                    <span>Book Now</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>

                  <a
                    href={`https://wa.me/${contactConfig.whatsappNumber}?text=${encodeURIComponent(heroWaText)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-glass btn-lg"
                  >
                    <MessageSquare className="h-4 w-4 text-[#FACC15]" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      <div className="section-container max-w-5xl mt-12 grid grid-cols-1 lg:grid-cols-3 gap-12">
        {/* ─── LEFT COLUMN (Details) ──────────────────────────────── */}
        <div className="lg:col-span-2 space-y-12">

          {/* Quick Answer (above-the-fold AI/snippet signal) */}
          {content?.tldr && (
            <TLDRSummary answer={content.tldr} facts={withPriceFact(slug, content.tldrFacts)} />
          )}
          <RouteFromPrice slug={slug} from={route.fromCity} to={route.toCity} />

          {/* Stylized route diagram — real distance/time from route data only. */}
          <RouteJourney
            from={route.fromCity}
            to={route.toCity}
            distance={`~${route.distance} km`}
            duration={`~${formatDuration(route.duration)}`}
            vehicleLabel="Private car & chauffeur"
          />

          {/* On-page lead form — easy, structured, hands off to WhatsApp with the
              trip pre-filled. Private-transfer framing. Config-driven per slug. */}
          {leadForm && (
            <section id="route-quote">
              <div className="section-head mb-6">
                <span className="t-eyebrow">Private Transfer Quote</span>
                <h2 className="t-h2 !text-[clamp(1.5rem,2.6vw,2rem)]">
                  {leadForm.heading}
                </h2>
                <p className="t-lead !text-[0.95rem]">
                  {leadForm.blurb}
                </p>
              </div>
              {corridor ? (
                <WhatsAppQuoteForm
                  defaultPickup={leadForm.pickup}
                  defaultDropoff={leadForm.dropoff}
                  pickupPlaceholder={`Pickup address in ${route.fromCity}`}
                  dropoffPlaceholder={`Drop-off address in ${route.toCity}`}
                  messageIntro={`Hello, I'd like a quote for a private cross-border transfer from ${placeWithCountry(route.fromCity, corridor)} to ${placeWithCountry(route.toCity, corridor)}.`}
                  showNotes
                  submitLabel="Request a Cross-Border Quote"
                />
              ) : (
                <WhatsAppQuoteForm defaultPickup={leadForm.pickup} defaultDropoff={leadForm.dropoff} />
              )}
            </section>
          )}

          {/* Contextual Internal Links for JED -> Makkah */}
          {slug === "jeddah-airport-to-makkah" && (
            <div className="rounded-2xl border border-[#16A34A]/20 bg-[#F0FDF4] p-4 text-xs text-[#334155] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="font-medium">Planning your flight arrival or pilgrimage logistics?</span>
              <div className="flex flex-wrap items-center gap-4 font-bold shrink-0">
                <Link href="/airports/king-abdulaziz-jeddah" className="text-[#16A34A] hover:underline inline-flex items-center gap-1">
                  Jeddah Airport Transfer Guide &rarr;
                </Link>
                <Link href="/services/umrah-transport" className="text-[#16A34A] hover:underline inline-flex items-center gap-1">
                  Umrah Transport Services &rarr;
                </Link>
              </div>
            </div>
          )}

          {/* Contextual Internal Links for Makkah -> Madinah */}
          {slug === "makkah-to-madinah" && (
            <div className="rounded-2xl border border-[#16A34A]/20 bg-[#F0FDF4] p-4 text-xs text-[#334155] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="font-medium">Travelling between the Holy Cities for Umrah?</span>
              <div className="flex flex-wrap items-center gap-4 font-bold shrink-0">
                <Link href="/airports/prince-mohammad-madinah" className="text-[#16A34A] hover:underline inline-flex items-center gap-1">
                  Madinah Airport (MED) taxi &rarr;
                </Link>
                <Link href="/services/umrah-transport" className="text-[#16A34A] hover:underline inline-flex items-center gap-1">
                  Umrah Transport Services &rarr;
                </Link>
                <Link href="/services/madinah-ziyarat" className="text-[#16A34A] hover:underline inline-flex items-center gap-1">
                  Madinah Ziyarat Tours &rarr;
                </Link>
              </div>
            </div>
          )}

          {/* Contextual Internal Links for Jeddah -> Madinah (Madinah cluster) */}
          {slug === "jeddah-to-madinah" && (
            <div className="rounded-2xl border border-[#16A34A]/20 bg-[#F0FDF4] p-4 text-xs text-[#334155] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="font-medium">Arriving for Umrah or Ziyarah in Madinah?</span>
              <div className="flex flex-wrap items-center gap-4 font-bold shrink-0">
                <Link href="/airports/prince-mohammad-madinah" className="text-[#16A34A] hover:underline inline-flex items-center gap-1">
                  Madinah Airport (MED) taxi &rarr;
                </Link>
                <Link href="/routes/makkah-to-madinah" className="text-[#16A34A] hover:underline inline-flex items-center gap-1">
                  Makkah to Madinah taxi &rarr;
                </Link>
                <Link href="/locations/madinah" className="text-[#16A34A] hover:underline inline-flex items-center gap-1">
                  Madinah chauffeur service &rarr;
                </Link>
              </div>
            </div>
          )}

          {distanceGuide && (
            <Link
              href={`/distance/${distanceGuide.slug}`}
              className="flex items-center justify-between gap-3 rounded-2xl border border-[#16A34A]/20 bg-[#F0FDF4] px-5 py-4 hover:border-[#16A34A]/45 transition-colors"
            >
              <span className="text-sm font-semibold text-[#166534]">
                {route.fromCity} to {route.toCity} distance, driving time &amp; journey guide
              </span>
              <ArrowRight className="h-4 w-4 text-[#16A34A] shrink-0" />
            </Link>
          )}

          {/* Vehicles & Pricing */}
          <section>
            <h2 className="font-heading text-2xl font-bold mb-6 flex items-center gap-3">
              <Car className="text-[#C9A84C]" />
              {isMk ? "Choose the Right Vehicle for Your Group" : <>Vehicle Options for {route.fromCity} to {route.toCity}</>}
            </h2>
            <p className="text-[0.7rem] text-[#6B7280] mb-6">* All fares are fixed with zero surge pricing — confirmed on WhatsApp or email prior to dispatch.</p>
            <div className="grid sm:grid-cols-2 gap-5">
              {vehicles.map((v) => (
                <div key={v.key} className="border border-[#16A34A]/15 rounded-2xl bg-white overflow-hidden group hover:border-[#16A34A]/40 transition-all duration-300 shadow-sm hover:shadow-md flex flex-col justify-between">
                  <div>
                    <div className="h-36 relative overflow-hidden bg-[#FAFAF7]">
                      <Image src={v.img} alt={`${v.name} for ${route.fromCity} to ${route.toCity} transfer`} fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover group-hover:scale-105 transition-transform duration-500" />
                      <div className="absolute inset-0 bg-gradient-to-t from-white via-transparent to-transparent" />
                      <span className="absolute top-3 right-3 rounded-full bg-[#16A34A]/90 backdrop-blur-md px-3 py-1 text-[0.6rem] font-bold text-white uppercase tracking-wider">
                        Clear Quote
                      </span>
                    </div>
                    <div className="p-5 relative -mt-4">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <h3 className="font-bold text-lg text-[#1C1C1C]">{v.name}</h3>
                          <p className="text-[0.68rem] text-[#16A34A] font-semibold mt-0.5">{v.note}</p>
                          <div className="flex items-center gap-3 text-[0.7rem] text-[#6B7280] font-semibold mt-1">
                            <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5 text-[#C9A84C]" /> {v.pax} Passengers</span>
                            <span className="flex items-center gap-1"><Briefcase className="h-3.5 w-3.5 text-[#C9A84C]" /> {v.luggage} Bags</span>
                          </div>
                        </div>
                        <a
                          href={`https://wa.me/${contactConfig.whatsappNumber}?text=${encodeURIComponent(
                            `Salam! I'd like a quote:\n\n• Vehicle: ${v.name}\n• From: ${route.fromCity}\n• To: ${route.toCity}\n• Date & time: \n• Passengers: `
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0 flex flex-col items-end gap-1.5"
                        >
                          <span className="text-[0.55rem] uppercase tracking-wider text-[#6B7280]">Fare</span>
                          <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#16A34A] px-3 py-1.5 text-[0.62rem] font-bold uppercase tracking-wide text-white hover:bg-[#15803D] transition-colors">
                            <MessageSquare className="h-3 w-3" />
                            Request Quote
                          </span>
                        </a>
                      </div>
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-0">
                    <Link
                      href={`/book?pickup=${encodeURIComponent(route.fromCity)}&dropoff=${encodeURIComponent(route.toCity)}&vehicle=${v.key}`}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F0FDF4] border border-[#16A34A]/25 py-2.5 text-xs font-bold uppercase text-[#16A34A] hover:bg-[#16A34A] hover:text-white transition-all"
                    >
                      Book This Vehicle <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* ─── CROSS-BORDER CORRIDOR BLOCK (lib/data/cross-border.ts) ─── */}
          {corridor && (
            <CrossBorderRouteSections
              slug={slug}
              fromCity={route.fromCity}
              toCity={route.toCity}
              corridor={corridor}
              showJourney={!KUWAIT_ROUTE_SECTIONS[slug]}
            />
          )}

          {/* ─── BESPOKE KUWAIT CROSS-BORDER SECTIONS (data-driven) ─── */}
          {KUWAIT_ROUTE_SECTIONS[slug] && (
            <KuwaitRouteSections
              slug={slug}
              fromCity={route.fromCity}
              toCity={route.toCity}
              whatsappNumber={contactConfig.whatsappNumber}
              config={KUWAIT_ROUTE_SECTIONS[slug]}
            />
          )}

          {/* ─── 4-STEP TRANSFER PROCESS (JED -> Makkah) ─── */}
          {slug === "jeddah-airport-to-makkah" && (
            <section className="bg-white border border-[#16A34A]/15 rounded-3xl p-8 shadow-sm">
              <div className="mb-8">
                <span className="t-eyebrow">Simple 4-Step Process</span>
                <h2 className="font-heading text-2xl font-bold mt-1 text-[#1C1C1C]">
                  How Your Jeddah Airport Transfer Works
                </h2>
              </div>

              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { step: "1", title: "Flight Tracked", desc: "We monitor your flight status in real time for delays.", icon: Plane },
                  { step: "2", title: "Meet Your Driver", desc: "Meet your driver at the agreed airport pickup point.", icon: UserCheck },
                  { step: "3", title: "Prayer or Rest Stop", desc: "Request a prayer or rest stop in advance if you need one.", icon: Compass },
                  { step: "4", title: "Makkah Hotel Drop-Off", desc: "Direct drop-off at your requested Makkah destination.", icon: MapPin },
                ].map((s, idx) => {
                  const Icon = s.icon;
                  return (
                    <div key={idx} className="bg-[#FAFAF7] rounded-2xl p-5 border border-[#16A34A]/10 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between mb-4">
                          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#16A34A] text-xs font-bold text-white">
                            {s.step}
                          </span>
                          <Icon className="h-5 w-5 text-[#C9A84C]" />
                        </div>
                        <h3 className="font-bold text-sm text-[#1C1C1C] mb-1.5">{s.title}</h3>
                        <p className="text-xs text-[#6B7280] leading-relaxed">{s.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* ─── 4-STEP TRANSFER PROCESS (Makkah -> Madinah) ─── */}
          {slug === "makkah-to-madinah" && (
            <section className="bg-white border border-[#16A34A]/15 rounded-3xl p-8 shadow-sm">
              <div className="mb-8">
                <span className="t-eyebrow">Simple 4-Step Process</span>
                <h2 className="font-heading text-2xl font-bold mt-1 text-[#1C1C1C]">
                  How Your Makkah to Madinah Transfer Works
                </h2>
              </div>

              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { step: "1", title: "Makkah Pickup", desc: "Driver collects you from your requested Makkah pickup point.", icon: MapPin },
                  { step: "2", title: "On the Road", desc: "About 4 to 5 hours north to Madinah, with stops when you ask.", icon: Navigation },
                  { step: "3", title: "Prayer & Rest Stop", desc: "Optional stops for prayer, food, or refreshments along the way.", icon: Coffee },
                  { step: "4", title: "Madinah Drop-Off", desc: "Direct drop-off at your requested Madinah destination.", icon: MapPin },
                ].map((s, idx) => {
                  const Icon = s.icon;
                  return (
                    <div key={idx} className="bg-[#FAFAF7] rounded-2xl p-5 border border-[#16A34A]/10 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between mb-4">
                          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#16A34A] text-xs font-bold text-white">
                            {s.step}
                          </span>
                          <Icon className="h-5 w-5 text-[#C9A84C]" />
                        </div>
                        <h3 className="font-bold text-sm text-[#1C1C1C] mb-1.5">{s.title}</h3>
                        <p className="text-xs text-[#6B7280] leading-relaxed">{s.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* ─── WHAT'S INCLUDED TRUST STRIP (JED -> Makkah) ─── */}
          {slug === "jeddah-airport-to-makkah" && (
            <section className="bg-gradient-to-r from-[#F0FDF4] via-white to-[#F0FDF4] border border-[#16A34A]/20 rounded-3xl p-8 shadow-sm">
              <h2 className="font-heading text-xl font-bold mb-6 flex items-center gap-2 text-[#1C1C1C]">
                <ShieldCheck className="h-5 w-5 text-[#16A34A]" />
                What&apos;s Included in Your JED ➔ Makkah Transfer
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  { title: "Clear-Price Private Transfer", desc: "Confirmed upfront fare with zero surge pricing." },
                  { title: "Meet & Greet Service", desc: "Driver waits in the arrivals hall." },
                  { title: "Real-Time Flight Tracking", desc: "We track your landing time automatically." },
                  { title: "15–30 Mins Free Waiting", desc: "Time for baggage collection and customs." },
                  { title: "Direct Hotel Drop-Off", desc: "Door-to-door service at your Makkah hotel." },
                  { title: "Prayer & Rest Stops", desc: "Available on request along the way." },
                ].map((item, idx) => (
                  <div key={idx} className="flex gap-3 bg-white p-4 rounded-2xl border border-[#16A34A]/12 shadow-2xs">
                    <CheckCircle2 className="h-5 w-5 text-[#16A34A] shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-bold text-xs text-[#1C1C1C]">{item.title}</h4>
                      <p className="text-[0.7rem] text-[#6B7280] mt-0.5">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ─── WHAT'S INCLUDED TRUST STRIP (Makkah -> Madinah) ─── */}
          {slug === "makkah-to-madinah" && (
            <section className="bg-gradient-to-r from-[#F0FDF4] via-white to-[#F0FDF4] border border-[#16A34A]/20 rounded-3xl p-8 shadow-sm">
              <h2 className="font-heading text-xl font-bold mb-6 flex items-center gap-2 text-[#1C1C1C]">
                <ShieldCheck className="h-5 w-5 text-[#16A34A]" />
                What&apos;s Included in Your Makkah ➔ Madinah Transfer
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  { title: "Clear-Price Private Transfer", desc: "Confirmed upfront fare — no meter, no surge." },
                  { title: "24/7 Booking & Contact", desc: "Book and travel any time, day or night." },
                  { title: "Spacious Luggage Capacity", desc: "SUVs and vans available for families with luggage." },
                  { title: "Prayer & Rest Stops", desc: "Complimentary stops along the highway on request." },
                  { title: "Makkah Pickup", desc: "Collected from your requested Makkah pickup point." },
                  { title: "Madinah Drop-Off", desc: "Direct drop-off at your requested Madinah destination." },
                ].map((item, idx) => (
                  <div key={idx} className="flex gap-3 bg-white p-4 rounded-2xl border border-[#16A34A]/12 shadow-2xs">
                    <CheckCircle2 className="h-5 w-5 text-[#16A34A] shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-bold text-xs text-[#1C1C1C]">{item.title}</h4>
                      <p className="text-[0.7rem] text-[#6B7280] mt-0.5">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ─── PILGRIM INTENT VISUAL BLOCK (JED -> Makkah) ─── */}
          {slug === "jeddah-airport-to-makkah" && (
            <section className="bg-white border border-[#C9A84C]/25 rounded-3xl p-8 relative overflow-hidden shadow-sm">
              <div className="max-w-2xl space-y-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C9A84C]/10 border border-[#C9A84C]/30 px-3 py-1 text-[0.65rem] font-bold uppercase tracking-wider text-[#16A34A]">
                  Umrah &amp; Hajj Pilgrims
                </span>
                <h2 className="font-heading text-2xl font-bold text-[#1C1C1C]">
                  Jeddah Airport to Makkah for Umrah Travelers
                </h2>
                <p className="text-xs sm:text-sm text-[#6B7280] leading-relaxed">
                  Arriving at King Abdulaziz International Airport (JED) for Umrah? Whether your flight lands late at night or early in the morning, 24/7 pre-booked private transfers make the journey seamless. We provide spacious vehicles for family luggage, direct drop-off at your requested Makkah destination, and prayer or rest stops on request.
                </p>
                <div className="flex flex-wrap items-center gap-4 pt-2 text-xs font-bold">
                  <Link href="/services/umrah-transport" className="text-[#16A34A] hover:underline inline-flex items-center gap-1">
                    Umrah Transport Services &rarr;
                  </Link>
                  <Link href="/services/makkah-ziyarat" className="text-[#16A34A] hover:underline inline-flex items-center gap-1">
                    Makkah Ziyarat Tours &rarr;
                  </Link>
                </div>
              </div>
            </section>
          )}

          {/* ─── PILGRIM INTENT VISUAL BLOCK (Makkah -> Madinah) ─── */}
          {slug === "makkah-to-madinah" && (
            <section className="bg-white border border-[#C9A84C]/25 rounded-3xl p-8 relative overflow-hidden shadow-sm">
              <div className="max-w-2xl space-y-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C9A84C]/10 border border-[#C9A84C]/30 px-3 py-1 text-[0.65rem] font-bold uppercase tracking-wider text-[#16A34A]">
                  Umrah Travelers
                </span>
                <h2 className="font-heading text-2xl font-bold text-[#1C1C1C]">
                  Makkah to Madinah Taxi for Umrah Travelers
                </h2>
                <p className="text-xs sm:text-sm text-[#6B7280] leading-relaxed">
                  Completing your Umrah in Makkah and continuing to Madinah? This private intercity transfer covers the approximately 430 km journey in around 4 to 5 hours by road. Suitable for individuals, couples, and families — with spacious vehicles for luggage and prayer or rest stops along the way. The fare is fixed, confirmed on WhatsApp and confirmed before booking.
                </p>
                <div className="flex flex-wrap items-center gap-4 pt-2 text-xs font-bold">
                  <Link href="/locations/makkah" className="text-[#16A34A] hover:underline inline-flex items-center gap-1">
                    Makkah taxi services &rarr;
                  </Link>
                  <Link href="/locations/madinah" className="text-[#16A34A] hover:underline inline-flex items-center gap-1">
                    Madinah taxi services &rarr;
                  </Link>
                  <Link href="/services/umrah-transport" className="text-[#16A34A] hover:underline inline-flex items-center gap-1">
                    Umrah transport &rarr;
                  </Link>
                  <Link href="/services/madinah-ziyarat" className="text-[#16A34A] hover:underline inline-flex items-center gap-1">
                    Madinah Ziyarat tours &rarr;
                  </Link>
                </div>
              </div>
            </section>
          )}

          {/* Route Tips */}
          <section className="bg-white border border-[#16A34A]/12 rounded-3xl p-8">
            <h2 className="font-heading text-2xl font-bold mb-6 flex items-center gap-3">
              <AlertTriangle className="text-[#C9A84C]" />
              {isMk ? <>{route.fromCity} to {route.toCity}: Route Details &amp; Tips</> : <>Route Tips &amp; Information</>}
            </h2>
            <ul className="space-y-4">
              <li className="flex gap-4">
                <CheckCircle2 className="h-5 w-5 text-[#C9A84C] shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-sm">Clear, All-Inclusive Pricing</h4>
                  <p className="text-xs text-[#6B7280] mt-1">Your fare is confirmed with you on WhatsApp before booking. No hidden fees and no surge pricing.</p>
                </div>
              </li>
              <li className="flex gap-4">
                <CheckCircle2 className="h-5 w-5 text-[#C9A84C] shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-sm">Meet &amp; Greet Service</h4>
                  <p className="text-xs text-[#6B7280] mt-1">Your driver will wait at the pickup location.</p>
                </div>
              </li>
              <li className="flex gap-4">
                <ShieldCheck className="h-5 w-5 text-[#C9A84C] shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-sm">English &amp; Arabic-Speaking Drivers</h4>
                  <p className="text-xs text-[#6B7280] mt-1">
                    {hasCredential(credentials.motLicenseNumber)
                      ? `Drivers in our partner network speak English and Arabic (Licence ${credentials.motLicenseNumber}).`
                      : "Drivers in our partner network speak English and Arabic, and trips run 24 hours a day."}
                  </p>
                </div>
              </li>
            </ul>
          </section>

          {/* ─── INLINE BOOKING CTA BEFORE FAQ (JED -> Makkah) ─── */}
          {slug === "jeddah-airport-to-makkah" && (
            <section className="premium-dark-section bg-gradient-to-br from-[#16A34A] to-[#116B32] rounded-3xl p-8 sm:p-10 text-white text-center shadow-xl space-y-6">
              <div className="max-w-xl mx-auto space-y-3">
                <h2 className="font-heading text-2xl sm:text-3xl font-extrabold">
                  Ready to Travel from Jeddah Airport to Makkah?
                </h2>
                <p className="text-xs sm:text-sm text-white/90 leading-relaxed">
                  Book your private transfer in under 2 minutes. Free cancellation up to 24 hours before pickup.
                </p>
              </div>

              <div className="flex flex-wrap justify-center items-center gap-4 text-xs font-bold uppercase tracking-wider pt-2">
                <Link
                  href={`/book?pickup=${encodeURIComponent(route.fromCity)}&dropoff=${encodeURIComponent(route.toCity)}`}
                  className="rounded-full bg-[#FACC15] px-8 py-3.5 text-[#1C1C1C] hover:bg-[#e5b810] transition-all hover:scale-105 shadow-md"
                >
                  Book Jeddah Airport ➔ Makkah
                </Link>
                <a
                  href={`https://wa.me/${contactConfig.whatsappNumber}?text=${encodeURIComponent(
                    `Salam! I want to book a taxi from Jeddah Airport to Makkah.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full bg-white px-7 py-3.5 text-[#16A34A] hover:bg-white/90 transition-all hover:scale-105"
                >
                  WhatsApp Booking
                </a>
              </div>
            </section>
          )}

          {/* ─── INLINE BOOKING CTA BEFORE FAQ (Makkah -> Madinah) ─── */}
          {slug === "makkah-to-madinah" && (
            <section className="premium-dark-section bg-gradient-to-br from-[#16A34A] to-[#116B32] rounded-3xl p-8 sm:p-10 text-white text-center shadow-xl space-y-6">
              <div className="max-w-xl mx-auto space-y-3">
                <h2 className="font-heading text-2xl sm:text-3xl font-extrabold">
                  Ready to Travel from Makkah to Madinah?
                </h2>
                <p className="text-xs sm:text-sm text-white/90 leading-relaxed">
                  Book your private transfer in under 2 minutes. Free cancellation up to 24 hours before pickup.
                </p>
              </div>

              <div className="flex flex-wrap justify-center items-center gap-4 text-xs font-bold uppercase tracking-wider pt-2">
                <Link
                  href={`/book?pickup=${encodeURIComponent(route.fromCity)}&dropoff=${encodeURIComponent(route.toCity)}`}
                  className="rounded-full bg-[#FACC15] px-8 py-3.5 text-[#1C1C1C] hover:bg-[#e5b810] transition-all hover:scale-105 shadow-md"
                >
                  Book Makkah ➔ Madinah Taxi
                </Link>
                <a
                  href={`https://wa.me/${contactConfig.whatsappNumber}?text=${encodeURIComponent(
                    `Salam! I want to book a private transfer from Makkah to Madinah.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full bg-white px-7 py-3.5 text-[#16A34A] hover:bg-white/90 transition-all hover:scale-105"
                >
                  WhatsApp Booking
                </a>
              </div>
            </section>
          )}

          {slug === "riyadh-to-al-qassim-airport" && <QassimAirportSections locale="en" />}

          {(slug === "makkah-to-madinah" || slug === "madinah-to-makkah") && (
            <HolyCitySections locale="en" dir={slug} />
          )}

          {(slug === "jeddah-to-madinah" || slug === "madinah-to-jeddah") && (
            <JeddahMadinahSections locale="en" dir={slug} />
          )}

          {/* ─── WHAT'S INCLUDED + PRIVATE-VS-PUBLIC (Riyadh -> Dammam) ───
              Every line below is confirmed in seo/facts.md (2026-10-01 / 2026-10-03).
              {{TODO}} tolls/fuel inclusion, quote turnaround, driver vetting — not stated until confirmed. */}
          {slug === "riyadh-to-dammam" && (
            <section className="bg-white border border-[#16A34A]/12 rounded-3xl p-8 shadow-sm">
              <div className="max-w-3xl space-y-5">
                <h2 className="font-heading text-2xl font-bold text-[#1C1C1C]">What you get on a Riyadh to Dammam private transfer</h2>
                <p className="text-sm text-[#4B5563] leading-relaxed">
                  A private transfer means one vehicle and one chauffeur for your party only, not a shared ride. The terms below apply to every booking on this route.
                </p>
                <ul className="grid gap-3 sm:grid-cols-2 text-sm text-[#1C1C1C]">
                  {[
                    "Fixed fare quoted and agreed before you book — no meter, no surge",
                    "Free cancellation up to 24 hours before pickup",
                    "15–30 minutes of free waiting time",
                    "Pay the driver in cash or by bank transfer; e-receipt on request",
                    "English- and Arabic-speaking drivers",
                    "Available 24/7, including early-morning and late-night departures",
                  ].map((t) => (
                    <li key={t} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>

                <h3 className="font-heading text-xl font-bold text-[#1C1C1C] pt-2">Private car, train or bus between Riyadh and Dammam?</h3>
                <p className="text-sm text-[#4B5563] leading-relaxed">
                  A private car is the better fit when you travel with luggage, as a family or team, or need to start and finish at specific addresses on your own schedule. Public options can be cheaper per person for a solo traveller who is happy to work around fixed stations and timetables, so compare before you decide.
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <caption className="sr-only">Private transfer compared with public transport between Riyadh and Dammam</caption>
                    <thead>
                      <tr className="border-b border-[#16A34A]/20 text-[#1C1C1C]">
                        <th scope="col" className="py-2 pr-4 font-semibold">Consideration</th>
                        <th scope="col" className="py-2 pr-4 font-semibold">Private transfer</th>
                        <th scope="col" className="py-2 font-semibold">Train or bus</th>
                      </tr>
                    </thead>
                    <tbody className="text-[#4B5563]">
                      <tr className="border-b border-[#16A34A]/10"><th scope="row" className="py-2 pr-4 font-medium text-[#1C1C1C]">Pickup and drop-off</th><td className="py-2 pr-4">Your address, hotel or office</td><td className="py-2">Fixed station or stop</td></tr>
                      <tr className="border-b border-[#16A34A]/10"><th scope="row" className="py-2 pr-4 font-medium text-[#1C1C1C]">Departure time</th><td className="py-2 pr-4">You choose, any hour</td><td className="py-2">Set timetable</td></tr>
                      <tr className="border-b border-[#16A34A]/10"><th scope="row" className="py-2 pr-4 font-medium text-[#1C1C1C]">Luggage and group</th><td className="py-2 pr-4">Sedan, SUV or van sized to your party</td><td className="py-2">Per-ticket limits</td></tr>
                      <tr><th scope="row" className="py-2 pr-4 font-medium text-[#1C1C1C]">Cost</th><td className="py-2 pr-4">One fixed fare per vehicle, shared across the party</td><td className="py-2">Priced per passenger</td></tr>
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href={`https://wa.me/${contactConfig.whatsappNumber}?text=${encodeURIComponent(
                      `Salam! I'd like a private transfer — Riyadh to Dammam.
• From (area/hotel in Riyadh): 
• To (area/hotel in Dammam): 
• Date & time: 
• Passengers & luggage: 
• Vehicle (Sedan / SUV / Van): `,
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary"
                  >
                    <MessageSquare className="h-4 w-4 text-[#FACC15]" />
                    Get a fixed fare on WhatsApp
                  </a>
                  <Link href="/services/corporate" className="btn btn-secondary">
                    Corporate quote and invoicing
                  </Link>
                </div>
              </div>
            </section>
          )}

          {/* ─── EASTERN PROVINCE / RIYADH LINKS (added 2026-11-16) ───
              Reverse route, distance guide and arrival pages for the two new
              Eastern-Province-origin routes, plus the reverse link that
              riyadh-to-alkhobar was missing. */}
          {EP_RIYADH_LINKS[slug] && (
            <section className="bg-white border border-[#16A34A]/12 rounded-3xl p-8 shadow-sm">
              <h2 className="font-heading text-2xl font-bold text-[#1C1C1C] mb-5">{EP_RIYADH_LINKS[slug].heading}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {EP_RIYADH_LINKS[slug].links.map((l) => (
                  <Link key={l.href} href={l.href} className="group flex min-h-[44px] items-center justify-between gap-3 rounded-xl border border-[#16A34A]/12 bg-[#FAFAF7] px-4 py-3 hover:border-[#16A34A]/35 transition-colors">
                    <span className="text-sm font-medium text-[#1C1C1C] group-hover:text-[#16A34A]">{l.label}</span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[#C9A84C]" />
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* ─── REVERSE-INTENT SECTION (Dammam -> Riyadh) ─── */}
          {slug === "riyadh-to-dammam" && (
            <section className="bg-white border border-[#16A34A]/12 rounded-3xl p-8 shadow-sm">
              <div className="max-w-2xl space-y-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C9A84C]/10 border border-[#C9A84C]/30 px-3 py-1 text-[0.65rem] font-bold uppercase tracking-wider text-[#16A34A]">
                  <Navigation className="h-3.5 w-3.5" />
                  Return &amp; Reverse Direction
                </span>
                <h2 className="font-heading text-2xl font-bold text-[#1C1C1C]">
                  Dammam to Riyadh Private Transfer
                </h2>
                <p className="text-xs sm:text-sm text-[#6B7280] leading-relaxed">
                  We arrange the Dammam to Riyadh direction as well as the outbound trip — book a taxi from Dammam to Riyadh one-way, or a same-day return for meetings in the capital. It is the same private, door-to-door service: a professional chauffeur collects you from your Dammam address (or Al Khobar and Dhahran nearby) and drives the ~410 km back to Riyadh in around 4 hours on Highway 40.
                </p>
                <p className="text-xs sm:text-sm text-[#6B7280] leading-relaxed">
                  Choose an executive sedan for 1–3 business travellers, a GMC SUV for families or teams, or a Staria van for larger groups with luggage. For companies moving staff between the Eastern Province and Riyadh, we also arrange{" "}
                  <Link href="/services/corporate" className="text-[#16A34A] font-semibold hover:underline">corporate &amp; business transport</Link>{" "}
                  with hourly and one-way options. Share your Dammam pickup point, travel date and passenger count on WhatsApp and we confirm the fare before booking — no meter, no surge.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href={`https://wa.me/${contactConfig.whatsappNumber}?text=${encodeURIComponent(
                      `Salam! I'd like a private transfer — Dammam to Riyadh.\n• Pickup in Dammam (area/hotel): \n• Date & time: \n• Passengers: \n• Vehicle (Sedan / SUV / Van): `,
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary"
                  >
                    <MessageSquare className="h-4 w-4 text-[#FACC15]" />
                    Get a Dammam → Riyadh quote on WhatsApp
                  </a>
                </div>
                <div className="flex flex-wrap gap-3 pt-2">
                  <Link href="/routes/dammam-to-riyadh" className="inline-flex items-center gap-2 rounded-full border border-[#16A34A]/25 px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#16A34A] hover:bg-[#16A34A]/10 transition-all">
                    <ArrowRight className="h-3.5 w-3.5" /> Dammam to Riyadh route page
                  </Link>
                  <Link href="/locations/dammam" className="inline-flex items-center gap-2 rounded-full border border-[#C9A84C]/25 px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#C9A84C] hover:bg-[#C9A84C]/10 transition-all">
                    <MapPin className="h-3.5 w-3.5" /> Taxi service in Dammam
                  </Link>
                  <Link href="/routes/riyadh-to-alkhobar" className="inline-flex items-center gap-2 rounded-full border border-[#16A34A]/25 px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#16A34A] hover:bg-[#16A34A]/10 transition-all">
                    <ArrowRight className="h-3.5 w-3.5" /> Riyadh to Al Khobar
                  </Link>
                  <Link href="/routes/dammam-to-manama" className="inline-flex items-center gap-2 rounded-full border border-[#16A34A]/25 px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#16A34A] hover:bg-[#16A34A]/10 transition-all">
                    <ArrowRight className="h-3.5 w-3.5" /> Dammam to Bahrain
                  </Link>
                  <Link href="/routes/dammam-to-doha" className="inline-flex items-center gap-2 rounded-full border border-[#16A34A]/25 px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#16A34A] hover:bg-[#16A34A]/10 transition-all">
                    <ArrowRight className="h-3.5 w-3.5" /> Dammam to Doha
                  </Link>
                  <Link href="/routes/dammam-to-kuwait" className="inline-flex items-center gap-2 rounded-full border border-[#16A34A]/25 px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#16A34A] hover:bg-[#16A34A]/10 transition-all">
                    <ArrowRight className="h-3.5 w-3.5" /> Dammam to Kuwait
                  </Link>
                </div>
              </div>
            </section>
          )}

          {/* ─── CORPORATE / DELEGATION (Path B) — business-corridor routes ── */}
          {corporate && (
            <section className="rounded-3xl border border-[#16A34A]/15 bg-[#0F172A] p-8 text-white shadow-sm">
              <div className="max-w-2xl space-y-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15]/15 border border-[#FACC15]/30 px-3 py-1 text-[0.65rem] font-bold uppercase tracking-wider text-[#FACC15]">
                  <Briefcase className="h-3.5 w-3.5" /> Corporate &amp; Delegation Travel
                </span>
                <h2 className="font-heading text-2xl font-bold">
                  {corporate.heading}
                </h2>
                <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                  {corporate.intro}
                </p>
                <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                  Corporate invoicing can be arranged through our sister company. Send your company name, VAT number and PO reference with your enquiry and we&apos;ll confirm invoicing details before the booking is finalised.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href={`https://wa.me/${contactConfig.whatsappNumber}?text=${encodeURIComponent(corporate.waPrefill)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary"
                  >
                    <MessageSquare className="h-4 w-4 text-[#FACC15]" />
                    Corporate quote on WhatsApp
                  </a>
                  <a
                    href={`mailto:${contactConfig.email}?subject=${encodeURIComponent(corporate.emailSubject)}&body=${encodeURIComponent(corporate.emailBody)}`}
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
          )}

          {/* ─── HERITAGE DAY-CHARTER (Path B) — AlUla private tour ────────── */}
          {ALULA_NAV_SLUGS.includes(slug) && <AlulaRouteNav slug={slug} />}
          {(slug === "red-sea-airport-to-alula" || slug === "alula-to-red-sea-airport" || slug === "amaala-to-alula" || slug === "alula-to-amaala") && <RedSeaAlulaRouteSection />}

          {slug === "madinah-to-alula" && (
            <section className="rounded-3xl border border-[#16A34A]/15 bg-[#0F172A] p-8 text-white shadow-sm">
              <div className="max-w-2xl space-y-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15]/15 border border-[#FACC15]/30 px-3 py-1 text-[0.65rem] font-bold uppercase tracking-wider text-[#FACC15]">
                  <Compass className="h-3.5 w-3.5" /> Full-Day AlUla Private Tour
                </span>
                <h2 className="font-heading text-2xl font-bold">
                  Turn the drive into a full AlUla day
                </h2>
                <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                  Most travellers don&apos;t just want a one-way drop — they want AlUla for the day. Book a private car by the hour with your chauffeur waiting between stops: Hegra (Mada&apos;in Salih), Dadan, AlUla Old Town and Elephant Rock, then back to Madinah or your AlUla hotel. Comfortable, air-conditioned vehicles for families and small groups, at a fixed fare with no meter.
                </p>
                <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                  Planning for a group or through a travel agency? Send your dates and party size and we&apos;ll put together a private itinerary with one chauffeur for the whole day.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href={`https://wa.me/${contactConfig.whatsappNumber}?text=${encodeURIComponent(
                      `Salam! I'd like a full-day AlUla private tour from Madinah.\n• Date: \n• Passengers: \n• Vehicle (Sedan / SUV / Van): \n• Stops (Hegra / Dadan / Old Town / Elephant Rock): \n• Return same day or overnight? : `,
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary"
                  >
                    <MessageSquare className="h-4 w-4 text-[#FACC15]" />
                    Plan an AlUla day on WhatsApp
                  </a>
                  <a
                    href={`mailto:${contactConfig.email}?subject=${encodeURIComponent(
                      "AlUla private tour enquiry — from Madinah",
                    )}&body=${encodeURIComponent(
                      `Hello Taxi Saudi Arabia team,\n\nWe'd like a private car for a full-day AlUla tour from Madinah.\n\n• Contact name: \n• Travel date: \n• Passengers: \n• Vehicle preference (Sedan / SUV / Van): \n• Stops of interest (Hegra / Dadan / AlUla Old Town / Elephant Rock): \n• Return to Madinah same day, or overnight in AlUla?: \n\nPlease confirm a fixed fare before booking.\n\nThank you.`,
                    )}`}
                    className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/5 px-6 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/15 transition-all"
                  >
                    <Briefcase className="h-4 w-4 text-[#FACC15]" />
                    Email a tour enquiry
                  </a>
                </div>
                <p className="pt-1">
                  <Link href="/services/heritage-tours" className="text-[#FACC15] text-xs font-bold hover:underline">
                    See heritage &amp; sightseeing tours &rarr;
                  </Link>
                </p>
              </div>
            </section>
          )}

          {/* ─── UMRAH GROUP & FAMILY (Path B) — pilgrim corridors ─────────── */}
          {umrahGroup && (
            <section className="rounded-3xl border border-[#16A34A]/15 bg-[#0F172A] p-8 text-white shadow-sm">
              <div className="max-w-2xl space-y-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15]/15 border border-[#FACC15]/30 px-3 py-1 text-[0.65rem] font-bold uppercase tracking-wider text-[#FACC15]">
                  <Users className="h-3.5 w-3.5" /> Umrah Group &amp; Family Transfer
                </span>
                <h2 className="font-heading text-2xl font-bold">
                  {umrahGroup.heading}
                </h2>
                <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                  {umrahGroup.intro}
                </p>
                <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                  Organising for an Umrah group or through a travel agency? Send your details and party size and we&apos;ll put together the transfers with one point of contact and a written quote.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href={`https://wa.me/${contactConfig.whatsappNumber}?text=${encodeURIComponent(umrahGroup.waPrefill)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary"
                  >
                    <MessageSquare className="h-4 w-4 text-[#FACC15]" />
                    Group transfer on WhatsApp
                  </a>
                  <a
                    href={`mailto:${contactConfig.email}?subject=${encodeURIComponent(umrahGroup.emailSubject)}&body=${encodeURIComponent(umrahGroup.emailBody)}`}
                    className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/5 px-6 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/15 transition-all"
                  >
                    <Briefcase className="h-4 w-4 text-[#FACC15]" />
                    Email a group enquiry
                  </a>
                </div>
                <p className="pt-1">
                  <Link href="/services/umrah-transport" className="text-[#FACC15] text-xs font-bold hover:underline">
                    See Umrah transport services &rarr;
                  </Link>
                </p>
              </div>
            </section>
          )}

          {airportIntent && <AirportTransferSection data={airportIntent} path={`/routes/${slug}`} quoteAnchor="#route-quote" />}

          <RouteAnswersSection slug={slug} />

          {/* FAQs */}
          <section>
            <h2 className="font-heading text-2xl font-bold mb-6 flex items-center gap-3">
              <HelpCircle className="text-[#C9A84C]" />
              {isMk ? <>{route.fromCity} to {route.toCity} FAQs</> : <>Frequently Asked Questions</>}
            </h2>
            <div className="space-y-4">
              {faqs.map((faq, idx) => (
                <div key={idx} className="border border-[#16A34A]/12 rounded-2xl p-5 bg-white shadow-2xs">
                  <h4 className="font-bold text-sm text-[#1C1C1C] mb-2">{faq.question}</h4>
                  <p className="text-xs text-[#6B7280] leading-relaxed">{faq.answer}</p>
                </div>
              ))}
            </div>
          </section>

          {slug === "jeddah-airport-to-makkah" && (
            <section className="mt-16 border-t border-[#C9A84C]/10 pt-10">
              <h2 className="font-heading text-2xl font-bold mb-6">
                Book by Hotel Near Masjid al-Haram
              </h2>
              <p className="text-xs text-[#6B7280] mb-6">
                Already have a hotel booked? Same clear price, direct drop-off at your hotel entrance.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {MAKKAH_HOTEL_ROUTES.map((h) => (
                  <Link
                    key={h.slug}
                    href={`/routes/${h.slug}`}
                    className="group flex items-center justify-between rounded-2xl border border-[#16A34A]/12 bg-white px-5 py-4 hover:border-[#16A34A]/35 transition-all"
                  >
                    <span className="text-sm font-semibold">
                      Taxi to {h.hotel}
                      <span className="block text-[0.65rem] text-[#6B7280] font-normal mt-0.5">
                        80 km · confirmed on WhatsApp
                      </span>
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#C9A84C] shrink-0 group-hover:translate-x-1 transition-transform" />
                  </Link>
                ))}
              </div>
            </section>
          )}

          {slug === "jeddah-airport-to-makkah" && (
            <section className="mt-16 border-t border-[#C9A84C]/10 pt-10">
              <h2 className="font-heading text-2xl font-bold mb-6">
                More Jeddah &amp; Makkah Routes
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {MORE_JEDDAH_MAKKAH_ROUTES.map((r) => (
                  <Link
                    key={r.slug}
                    href={`/routes/${r.slug}`}
                    className="group flex items-center justify-between rounded-2xl border border-[#16A34A]/12 bg-white px-5 py-4 hover:border-[#16A34A]/35 transition-all"
                  >
                    <span className="text-sm font-semibold">
                      {r.label}
                      <span className="block text-[0.65rem] text-[#6B7280] font-normal mt-0.5">
                        {r.distance} km · Fare on WhatsApp
                      </span>
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#C9A84C] shrink-0 group-hover:translate-x-1 transition-transform" />
                  </Link>
                ))}
              </div>
            </section>
          )}

          {(slug === "madinah-to-makkah" || slug === "makkah-to-madinah") && (
            <section className="mt-16 border-t border-[#C9A84C]/10 pt-10">
              <h2 className="font-heading text-2xl font-bold mb-6">
                More Madinah Routes
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {MORE_MADINAH_ROUTES.map((r) => (
                  <Link
                    key={r.slug}
                    href={`/routes/${r.slug}`}
                    className="group flex items-center justify-between rounded-2xl border border-[#16A34A]/12 bg-white px-5 py-4 hover:border-[#16A34A]/35 transition-all"
                  >
                    <span className="text-sm font-semibold">
                      {r.label}
                      <span className="block text-[0.65rem] text-[#6B7280] font-normal mt-0.5">
                        {r.distance} km · Fare on WhatsApp
                      </span>
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#C9A84C] shrink-0 group-hover:translate-x-1 transition-transform" />
                  </Link>
                ))}
              </div>
            </section>
          )}

          {slug === "riyadh-airport-to-city" && (
            <section className="mt-16 border-t border-[#C9A84C]/10 pt-10">
              <h2 className="font-heading text-2xl font-bold mb-6">
                More Riyadh Routes
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {MORE_RIYADH_ROUTES.map((r) => (
                  <Link
                    key={r.slug}
                    href={`/routes/${r.slug}`}
                    className="group flex items-center justify-between rounded-2xl border border-[#16A34A]/12 bg-white px-5 py-4 hover:border-[#16A34A]/35 transition-all"
                  >
                    <span className="text-sm font-semibold">
                      {r.label}
                      <span className="block text-[0.65rem] text-[#6B7280] font-normal mt-0.5">
                        {r.distance} km · Fare on WhatsApp
                      </span>
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#C9A84C] shrink-0 group-hover:translate-x-1 transition-transform" />
                  </Link>
                ))}
              </div>
            </section>
          )}




          {mkContent && <MakkahRouteDetails details={mkContent.details} />}
          {isMk && <MakkahRouteLinks slug={slug} fromCity={route.fromCity} toCity={route.toCity} />}
          {isMd && <MadinahRouteJourney slug={slug} />}
          {isMd && <MadinahRouteLinks slug={slug} fromCity={route.fromCity} toCity={route.toCity} />}
          {TAIF_LINKED_SLUGS.includes(slug) && <TaifRouteLinks slug={slug} />}
          <RouteRelatedLinks slug={slug} fromCity={route.fromCity} toCity={route.toCity} />

        </div>

        {/* ─── RIGHT COLUMN (Booking Widget) ──────────────────────── */}
        <div className="lg:col-span-1">
          <div className="sticky top-[100px] bg-white border border-[#0F172A]/[0.07] rounded-3xl p-6 shadow-[0_2px_6px_rgba(15,23,42,0.04),0_24px_50px_-28px_rgba(15,23,42,0.35)]">
            <h3 className="font-heading text-xl font-bold mb-4">Book This Route</h3>
            
            <div className="space-y-4 mb-8">
              <div className="bg-[#FAFAF7] p-4 rounded-xl border border-[#C9A84C]/10 relative">
                <div className="absolute start-[1.36rem] top-7 bottom-7 w-0 border-s-2 border-dotted border-[#16A34A]/35" />
                
                <div className="flex items-center gap-3 mb-6 relative z-10">
                  <div className="w-3 h-3 rounded-full bg-[#16A34A] ring-4 ring-[#16A34A]/20" />
                  <div>
                    <p className="text-[0.6rem] text-[#6B7280] font-bold uppercase tracking-wider">Pickup</p>
                    <p className="font-bold text-sm truncate">{route.fromCity}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 relative z-10">
                  <div className="w-3 h-3 rounded-full bg-white border-[3px] border-[#16A34A]" />
                  <div>
                    <p className="text-[0.6rem] text-[#6B7280] font-bold uppercase tracking-wider">Dropoff</p>
                    <p className="font-bold text-sm truncate">{route.toCity}</p>
                  </div>
                </div>
              </div>
              
              <div className="flex justify-between items-center px-2">
                <span className="text-sm font-bold text-[#6B7280]">Fare</span>
                <span className="text-sm font-bold text-[#16A34A]">Confirmed on WhatsApp</span>
              </div>
            </div>

            <div className="space-y-3">
              <Link
                href={`/book?pickup=${encodeURIComponent(route.fromCity)}&dropoff=${encodeURIComponent(route.toCity)}`}
                className="btn btn-primary btn-lg btn-block"
              >
                Proceed to Booking <ArrowRight className="h-4 w-4" />
              </Link>
              
              <a
                href={`https://wa.me/${contactConfig.whatsappNumber}?text=${encodeURIComponent(
                  `Salam! I want to book a taxi with Taxi Saudi Arabia.\n\n` +
                    `• From: \n` +
                    `• To: \n` +
                    `• Date & time: \n` +
                    `• Passengers & luggage: \n` +
                    `• Vehicle (Sedan / SUV / Van): `,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-whatsapp btn-lg btn-block"
              >
                Book via WhatsApp
              </a>
            </div>
            
            <p className="text-center text-[0.6rem] text-[#6B7280] mt-4">Free cancellation up to 24h before pickup</p>
          </div>
        </div>
      </div>

      {/* ─── MOBILE STICKY BOOKING BAR (JED -> Makkah) ─────────────── */}
      {slug === "jeddah-airport-to-makkah" && (
        <div data-sticky-cta className="fixed bottom-0 inset-x-0 z-50 lg:hidden bg-white/95 backdrop-blur-md border-t border-[#16A34A]/20 p-3 px-4 shadow-[0_-4px_20px_rgba(0,0,0,0.1)] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between gap-3 max-w-md mx-auto">
            <div>
              <p className="text-[0.65rem] font-bold text-[#1C1C1C] uppercase tracking-wider">JED ➔ Makkah</p>
              <p className="text-xs font-extrabold text-[#16A34A]">Fare on WhatsApp</p>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={`https://wa.me/${contactConfig.whatsappNumber}?text=${encodeURIComponent(
                  `Salam! I want to book a taxi from Jeddah Airport to Makkah.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-[#C9A84C]/40 bg-[#C9A84C]/10 px-3.5 py-2 text-xs font-bold text-[#16A34A] hover:bg-[#C9A84C]/20 transition-all"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>WhatsApp</span>
              </a>
              <Link
                href={`/book?pickup=${encodeURIComponent(route.fromCity)}&dropoff=${encodeURIComponent(route.toCity)}`}
                className="inline-flex items-center gap-1 rounded-full bg-[#16A34A] px-4 py-2 text-xs font-bold uppercase text-white hover:bg-[#15803D] transition-all shadow-sm"
              >
                <span>Book Now</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ─── MOBILE STICKY BOOKING BAR (Makkah -> Madinah) ─────────────── */}
      {slug === "makkah-to-madinah" && (
        <div data-sticky-cta className="fixed bottom-0 inset-x-0 z-50 lg:hidden bg-white/95 backdrop-blur-md border-t border-[#16A34A]/20 p-3 px-4 shadow-[0_-4px_20px_rgba(0,0,0,0.1)] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between gap-3 max-w-md mx-auto">
            <div>
              <p className="text-[0.65rem] font-bold text-[#1C1C1C] uppercase tracking-wider">Makkah ➔ Madinah</p>
              <p className="text-xs font-extrabold text-[#16A34A]">Fare on WhatsApp</p>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={`https://wa.me/${contactConfig.whatsappNumber}?text=${encodeURIComponent(
                  `Salam! I want to book a private transfer from Makkah to Madinah.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-[#C9A84C]/40 bg-[#C9A84C]/10 px-3.5 py-2 text-xs font-bold text-[#16A34A] hover:bg-[#C9A84C]/20 transition-all"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>WhatsApp</span>
              </a>
              <Link
                href={`/book?pickup=${encodeURIComponent(route.fromCity)}&dropoff=${encodeURIComponent(route.toCity)}`}
                className="inline-flex items-center gap-1 rounded-full bg-[#16A34A] px-4 py-2 text-xs font-bold uppercase text-white hover:bg-[#15803D] transition-all shadow-sm"
              >
                <span>Book Now</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ─── MOBILE STICKY BOOKING BAR (enhanced lead-pass routes) ──────── */}
      {/* makkah-to-madinah & jeddah-airport-to-makkah are excluded — they render their own sticky bars above. */}
      {leadForm && slug !== "makkah-to-madinah" && slug !== "jeddah-airport-to-makkah" && (
        <div data-sticky-cta className="fixed bottom-0 inset-x-0 z-50 lg:hidden bg-white/95 backdrop-blur-md border-t border-[#16A34A]/20 p-3 px-4 shadow-[0_-4px_20px_rgba(0,0,0,0.1)] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between gap-3 max-w-md mx-auto">
            <div>
              <p className="text-[0.65rem] font-bold text-[#1C1C1C] uppercase tracking-wider">{route.fromCity} ➔ {route.toCity}</p>
              <p className="text-xs font-extrabold text-[#16A34A]">Private transfer · Fare on WhatsApp</p>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={`https://wa.me/${contactConfig.whatsappNumber}?text=${encodeURIComponent(heroWaText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-[#C9A84C]/40 bg-[#C9A84C]/10 px-3.5 py-2 text-xs font-bold text-[#16A34A] hover:bg-[#C9A84C]/20 transition-all"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>WhatsApp</span>
              </a>
              <Link
                href={`/book?pickup=${encodeURIComponent(route.fromCity)}&dropoff=${encodeURIComponent(route.toCity)}`}
                className="inline-flex items-center gap-1 rounded-full bg-[#16A34A] px-4 py-2 text-xs font-bold uppercase text-white hover:bg-[#15803D] transition-all shadow-sm"
              >
                <span>Book Now</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
