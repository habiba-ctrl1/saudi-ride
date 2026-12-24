// Verified-ride review links. The token is an HMAC of the quote reference, so a link can only be
// produced by us (server secret) and only works for that one ride. No DB column needed.
import { createHmac, timingSafeEqual } from "node:crypto";

const SITE = "https://taxisaudiarabia.com";

function secret() {
  return process.env.NEXTAUTH_SECRET || "";
}

export function reviewToken(ref: string): string {
  return createHmac("sha256", secret()).update(`review:${ref}`).digest("hex").slice(0, 20);
}

export function verifyReviewToken(ref: string, token: string): boolean {
  if (!secret() || !ref || !token) return false;
  const a = Buffer.from(reviewToken(ref));
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Absolute link to put in a receipt email / WhatsApp message. */
export function reviewUrlFor(ref: string): string {
  return `${SITE}/review?ref=${encodeURIComponent(ref)}&k=${reviewToken(ref)}`;
}

/** Optional Google Business Profile review link (set NEXT_PUBLIC_GOOGLE_REVIEW_URL once the owner has it). */
export const googleReviewUrl = process.env.NEXT_PUBLIC_GOOGLE_REVIEW_URL || "";

/**
 * Trustpilot AFS (Automatic Feedback Service). A receipt BCC'd to our unique Trustpilot address makes Trustpilot send the
 * customer its own invitation. Only a review written from THAT invitation is labelled "Verified" and tied to the ride; one
 * written from TRUSTPILOT_REVIEW_URL is "Unprompted".
 * https://help.trustpilot.com/s/article/About-Trustpilots-review-labels
 */
export const trustpilotInviteEmail = () => process.env.TRUSTPILOT_INVITE_EMAIL?.trim() || null;

/** AFS structured data, exactly in the format Trustpilot documents ("Add a structured data snippet for AFS"). */
export function trustpilotSnippet(d: { email: string; name?: string | null; ref?: string | null }): string {
  const data = { ...(d.name ? { recipientName: d.name } : {}), recipientEmail: d.email, ...(d.ref ? { referenceId: d.ref } : {}) };
  return `<script type="application/json+trustpilot">\n${JSON.stringify(data, null, 2).replace(/</g, "\\u003c")}\n</script>`;
}

/** Adds the AFS data to an email that is BCC'd to Trustpilot; any other email is returned unchanged. */
export function withTrustpilotData(html: string, m: { to: string; subject: string; bcc: string[]; name?: string | null; ref?: string | null }): string {
  const tp = trustpilotInviteEmail()?.toLowerCase();
  if (!tp || !m.bcc.some((b) => b.toLowerCase() === tp) || html.includes("application/json+trustpilot")) return html;
  return html + trustpilotSnippet({ email: m.to, name: m.name, ref: m.ref ?? m.subject.match(/TSA-\d{4}-\d{4,}/)?.[0] });
}

/** Where customers leave their review: the Trustpilot "evaluate" page (override with NEXT_PUBLIC_TRUSTPILOT_URL if it ever changes). */
export const TRUSTPILOT_REVIEW_URL = process.env.NEXT_PUBLIC_TRUSTPILOT_URL || "https://www.trustpilot.com/evaluate/taxisaudiarabia.com";
