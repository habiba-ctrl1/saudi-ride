// Create a login for a FUTURE supplier (cost-only portal at /supplier). The supplier must already exist in
// `partners` (Admin → Drivers). Prints a generated password ONCE — send it to the supplier privately.
// Not for Asim: his /vendor portal keeps its own env login and profit-share view.
// Usage: npx tsx --env-file=.env.local scripts/create-supplier-user.ts <partner-id> <email> ["Contact name"]
import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth/password";

async function main() {
  const [partnerId, emailRaw, name] = process.argv.slice(2);
  const email = emailRaw?.trim().toLowerCase();
  if (!partnerId || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Usage: create-supplier-user.ts <partner-id> <email> ["Contact name"]');
  }
  const p = await prisma.$queryRawUnsafe<{ name: string; is_active: boolean }[]>(`SELECT name, is_active FROM partners WHERE id = $1::uuid`, partnerId);
  if (!p.length) throw new Error("Partner not found");
  if (!p[0].is_active) throw new Error("Partner is inactive — activate it first");
  const password = randomBytes(12).toString("base64url");
  await prisma.$executeRawUnsafe(
    `INSERT INTO supplier_users (partner_id, email, name, password_hash) VALUES ($1::uuid, $2, $3, $4)`,
    partnerId, email, name ?? null, await hashPassword(password));
  console.log(`Supplier login created for ${p[0].name}\n  URL:      https://taxisaudiarabia.com/supplier/login\n  Email:    ${email}\n  Password: ${password}   (shown once)`);
}
main().catch((e) => { console.error(e.message); process.exit(1); }).finally(() => prisma.$disconnect());
