/**
 * Lead number for every INSERT into lead_inbox. The column default is lpad(n, 4), and lpad also CUTS longer numbers, so past
 * 9999 new leads got a number that already existed and were refused (Dec 2026: 54 website leads missing from the CRM).
 */
export const LEAD_REF_SQL = `'LD-' || to_char(now(),'YYYY') || '-' || nextval('public.lead_ref_seq')::text`;
