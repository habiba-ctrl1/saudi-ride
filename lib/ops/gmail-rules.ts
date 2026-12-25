// Which emails belong in the CRM. Pure functions (tested without a mailbox).
export type MailFacts = { from: string; subject: string; text: string; headers: Map<string, unknown> | Record<string, unknown> };

const header = (h: MailFacts["headers"], k: string) => (h instanceof Map ? h.get(k) : h[k]);

const TRANSPORT = /\b(taxi|transfers?|chauffeur|driver|ride|pick\s?-?up|drop\s?-?off|airport|car (?:hire|rental)|private car|limousine|sedan|suv|gmc|coaster|hiace|umrah|ziyarat?h?|quotation|quote|booking|fare|round trip|one way|from .{3,40} to .{3,40})\b/i;
const TRANSPORT_AR = /(تاكسي|توصيل|سائق|سيارة|مطار|حجز|مشوار|عمرة|سعر|رحلة|نقل|جمس|ليموزين)/;
const SALES = /\b(seo|backlinks?|guest posts?|link building|domain authority|rank(?:ing)? (?:on|in|your)|web ?design|website redesign|digital marketing|google rankings?|sponsored post|lead generation|unsubscribe|crypto|invoice overdue|webinar|newsletter|app development)\b/i;
const ROBOT = /(no-?reply|do-?not-?reply|mailer-daemon|postmaster|notifications?@|alerts?@|newsletter|support@(?:google|hostinger|trustpilot|resend)|@(?:.*\.)?(?:google|trustpilot|hostinger|cloudflare|github|resend|vercel|supabase|semrush|ahrefs|facebookmail|linkedin|improvmx|bing|microsoft)\.[a-z.]+$)/i;

export function mailVerdict(m: MailFacts, ownAddresses: string[]): "enquiry" | "skip" {
  const from = m.from.toLowerCase();
  if (!from || ownAddresses.some((a) => a && from === a.toLowerCase()) || from.endsWith("@taxisaudiarabia.com")) return "skip";
  if (ROBOT.test(from)) return "skip";
  if (header(m.headers, "list-unsubscribe") || header(m.headers, "list-id")) return "skip";
  if (/bulk|list|junk/i.test(String(header(m.headers, "precedence") ?? ""))) return "skip";
  const auto = String(header(m.headers, "auto-submitted") ?? "");
  if (auto && !/^no$/i.test(auto)) return "skip";
  const all = `${m.subject}\n${m.text.slice(0, 6000)}`;
  if (SALES.test(all)) return "skip";
  return TRANSPORT.test(all) || TRANSPORT_AR.test(all) ? "enquiry" : "skip";
}

/** Keep what the customer wrote now, drop the quoted thread below it. */
export function stripQuoted(text: string): string {
  const lines = text.replace(/\r/g, "").split("\n");
  const cut = lines.findIndex((l) => /^\s*(?:On .{5,120} wrote:|-{2,}\s*(?:Original|Forwarded) message|في .{5,120} كتب)/i.test(l) || /^_{10,}$/.test(l.trim()));
  return (cut > 0 ? lines.slice(0, cut) : lines).filter((l) => !/^\s*>/.test(l)).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
