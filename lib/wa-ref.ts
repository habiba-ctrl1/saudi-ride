// WhatsApp click reference ("Ref: W-7K3QX"). Client-safe, no imports with side effects.
// The tagger appends the line to every prefilled message sent to OUR business number, and logs
// the page it came from (see /api/track/wa-click). The owner matches the ref in /admin/wa-leads.

/** No 0/O/1/I/L — a customer may retype the code, so avoid look-alike characters. */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export const WA_REF_RE = /\bW-[2-9A-HJKMNP-Z]{5}\b/;
/** Any reference already present (ours, or a quote form's TSA-/Q- style ref): never add a second. */
const HAS_REF_RE = /\bRef\s*[:#]/i;

export function newWaRef(): string {
  const bytes = new Uint8Array(5);
  crypto.getRandomValues(bytes);
  return "W-" + Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

/** True for wa.me / api.whatsapp.com links that go to one of `numbers`. */
export function isBusinessWaUrl(url: URL, numbers: string[]): boolean {
  const host = url.hostname.replace(/^www\./, "");
  if (host === "wa.me") return numbers.includes(url.pathname.replace(/\D/g, ""));
  if (host === "api.whatsapp.com" || host === "web.whatsapp.com") {
    return numbers.includes((url.searchParams.get("phone") ?? "").replace(/\D/g, ""));
  }
  return false;
}

/** Returns the href with "Ref: …" appended to its text, or null if it already carries a ref.
 *  Re-encodes with encodeURIComponent (URLSearchParams would turn spaces into "+", which
 *  some WhatsApp clients show literally). Other query params are kept as they were. */
export function withWaRef(url: URL, ref: string): string | null {
  const text = url.searchParams.get("text") ?? "";
  if (HAS_REF_RE.test(text)) return null;
  const tagged = text ? `${text}\n\nRef: ${ref}` : `Ref: ${ref}`;
  const rest = url.search
    .replace(/^\?/, "")
    .split("&")
    .filter((p) => p && !p.startsWith("text="));
  rest.push(`text=${encodeURIComponent(tagged)}`);
  return `${url.origin}${url.pathname}?${rest.join("&")}`;
}
