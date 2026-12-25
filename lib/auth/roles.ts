// Role model — single place to grow into per-staff accounts later (owner decision 2026-11-22: she stays the
// only admin for the next 3 months, so no staff management is built yet). Today's live roles:
//   ADMIN    — owner, env credential (admin-login)
//   VENDOR   — Asim's profit-share ledger at /vendor (env credential) — sees quoted amount + profit BY AGREEMENT
//   SUPPLIER — future suppliers (supplier_users table) — cost-only view at /supplier, bound to one partner_id
//   CUSTOMER — legacy customer accounts
// Planned staff roles (not active): OPS_MANAGER, BOOKING_AGENT, FINANCE. When staff accounts are added, map
// them here and replace `role === "ADMIN"` checks with can(role, capability).

export type Role = "ADMIN" | "VENDOR" | "SUPPLIER" | "CUSTOMER" | "OPS_MANAGER" | "BOOKING_AGENT" | "FINANCE";

export type Capability =
  | "admin.access" | "leads.edit" | "quotes.price" | "finance.view" | "finance.edit" | "assign.driver" | "reports.view"
  | "vendor.ledger" | "supplier.own_bookings";

const MATRIX: Record<Role, Capability[]> = {
  ADMIN: ["admin.access", "leads.edit", "quotes.price", "finance.view", "finance.edit", "assign.driver", "reports.view", "vendor.ledger"],
  OPS_MANAGER: ["admin.access", "leads.edit", "quotes.price", "finance.view", "assign.driver", "reports.view"],
  BOOKING_AGENT: ["admin.access", "leads.edit", "quotes.price", "assign.driver"],
  FINANCE: ["admin.access", "finance.view", "finance.edit", "reports.view"],
  VENDOR: ["vendor.ledger"],
  SUPPLIER: ["supplier.own_bookings"],
  CUSTOMER: [],
};

export function can(role: string | undefined | null, cap: Capability): boolean {
  return !!role && (MATRIX[role as Role] ?? []).includes(cap);
}
