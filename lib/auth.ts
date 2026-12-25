import { PrismaAdapter } from "@auth/prisma-adapter";
import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { prisma } from "@/lib/prisma";
import { rateLimit, AUTH_LIMIT } from "@/lib/rate-limit";
import { verifyPassword } from "@/lib/auth/password";

// Brute-force guard for every credentials login (Stage 1, 2026-11-22): max 10 attempts per 15 min per IP and,
// separately, per account identifier. Throwing makes NextAuth return error "TooManyAttempts" to signIn().
// In-memory store (single Hostinger Node process); it resets on restart.
type ReqLike = { headers?: Record<string, string | string[] | undefined> } | undefined;
function loginGuard(kind: string, account: string | undefined, req: ReqLike) {
  const h = req?.headers ?? {};
  const fwd = h["x-forwarded-for"];
  const ip = (Array.isArray(fwd) ? fwd[0] : fwd)?.split(",")[0]?.trim() || (h["x-real-ip"] as string | undefined) || "unknown";
  const byIp = rateLimit({ key: `login:${kind}:ip:${ip}`, ...AUTH_LIMIT });
  const byAccount = account ? rateLimit({ key: `login:${kind}:acct:${account.toLowerCase()}`, ...AUTH_LIMIT }) : { success: true };
  if (!byIp.success || !byAccount.success) {
    console.warn(`[login-guard] ${kind} throttled ip=${ip} account=${account ?? "-"}`);
    throw new Error("TooManyAttempts");
  }
}

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  session: {
    strategy: "jwt",
  },
  providers: [
    // 1. Google OAuth Provider
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    }),
    
    // 2. Admin Login (Email/Password)
    CredentialsProvider({
      id: "admin-login",
      name: "Admin Login",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials, req) {
        // Normalise: trim stray spaces/newlines (common when pasting env
        // vars into Vercel) and compare email case-insensitively.
        const inputEmail = credentials?.email?.trim().toLowerCase();
        const inputPass = credentials?.password?.trim();
        loginGuard("admin", inputEmail, req as ReqLike);
        if (!inputEmail || !inputPass) return null;

        const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
        const adminPassword = process.env.ADMIN_PASSWORD?.trim();

        // Distinct server-side logs so the REAL reason shows in Vercel logs
        // instead of the generic "Invalid email or password" on the client.
        if (!adminEmail || !adminPassword) {
          console.error("[admin-login] ADMIN_EMAIL / ADMIN_PASSWORD env vars are not set in this environment");
          return null;
        }
        if (inputEmail !== adminEmail || inputPass !== adminPassword) {
          console.warn(`[admin-login] credential mismatch for "${inputEmail}"`);
          return null;
        }

        // Env is the source of truth. Try to attach the real DB id, but
        // don't fail login if the row is missing — env match is enough.
        const user = await prisma.user.findUnique({ where: { email: adminEmail } });
        return {
          id: user?.id ?? "admin",
          name: user?.name ?? "Admin",
          email: adminEmail,
          role: "ADMIN",
          loyaltyPoints: user?.loyaltyPoints ?? 0,
        };
      }
    }),

    // 2b. Vendor Login (separate credentials, role VENDOR — can only reach /vendor)
    CredentialsProvider({
      id: "vendor-login",
      name: "Vendor Login",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials, req) {
        const inputEmail = credentials?.email?.trim().toLowerCase();
        const inputPass = credentials?.password?.trim();
        loginGuard("vendor", inputEmail, req as ReqLike);
        const vendorEmail = process.env.VENDOR_EMAIL?.trim().toLowerCase();
        const vendorPassword = process.env.VENDOR_PASSWORD?.trim();
        if (!inputEmail || !inputPass || !vendorEmail || !vendorPassword) return null;
        if (inputEmail !== vendorEmail || inputPass !== vendorPassword) return null;
        return { id: "vendor", name: "Vendor", email: vendorEmail, role: "VENDOR", loyaltyPoints: 0 };
      }
    }),

    // 2c. Supplier Login — FUTURE suppliers (supplier_users table, scrypt hash). Role SUPPLIER, bound to one
    //     partner_id; can only reach /supplier (cost-only view, lib/supplier/access.ts).
    CredentialsProvider({
      id: "supplier-login",
      name: "Supplier Login",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials, req) {
        const inputEmail = credentials?.email?.trim().toLowerCase();
        const inputPass = credentials?.password ?? "";
        loginGuard("supplier", inputEmail, req as ReqLike);
        if (!inputEmail || !inputPass) return null;
        const rows = await prisma.$queryRawUnsafe<{ id: string; partner_id: string; name: string | null; password_hash: string }[]>(
          `SELECT u.id::text, u.partner_id::text, COALESCE(u.name, p.name) AS name, u.password_hash
             FROM supplier_users u JOIN partners p ON p.id = u.partner_id
            WHERE u.email = $1 AND u.is_active AND p.is_active`, inputEmail);
        if (!rows.length || !(await verifyPassword(inputPass, rows[0].password_hash))) return null;
        await prisma.$executeRawUnsafe(`UPDATE supplier_users SET last_login_at = now() WHERE id = $1::uuid`, rows[0].id).catch(() => {});
        return { id: `supplier:${rows[0].id}`, name: rows[0].name, email: inputEmail, role: "SUPPLIER", partnerId: rows[0].partner_id, loyaltyPoints: 0 };
      }
    }),

    // 3. Customer OTP Login
    CredentialsProvider({
      id: "phone-otp",
      name: "Phone OTP",
      credentials: {
        phone: { label: "Phone Number", type: "text" },
        otp: { label: "OTP Code", type: "text" }
      },
      async authorize(credentials, req) {
        loginGuard("otp", credentials?.phone?.replace(/\D/g, ""), req as ReqLike);
        if (!credentials?.phone || !credentials?.otp) return null;
        
        const user = await prisma.user.findUnique({ where: { phone: credentials.phone } });
        
        if (!user || !user.otpCode || !user.otpExpires) return null;
        
        // Check if OTP matches and is not expired
        if (user.otpCode !== credentials.otp || new Date() > user.otpExpires) {
          return null; // Invalid or expired OTP
        }
        
        // Clear OTP after successful login
        await prisma.user.update({
          where: { id: user.id },
          data: { otpCode: null, otpExpires: null }
        });
        
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          loyaltyPoints: user.loyaltyPoints,
        };
      }
    })
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: string }).role || "CUSTOMER";
        token.loyaltyPoints = (user as { loyaltyPoints?: number }).loyaltyPoints || 0;
        const partnerId = (user as { partnerId?: string }).partnerId;
        if (partnerId) token.partnerId = partnerId;
      }
      
      if (trigger === "update" && session) {
        token = { ...token, ...session.user };
      }
      
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        const customUser = session.user as { id?: string; role?: string; loyaltyPoints?: number };
        customUser.id = token.id as string;
        customUser.role = token.role as string;
        customUser.loyaltyPoints = token.loyaltyPoints as number;
        if (typeof token.partnerId === "string") (customUser as { partnerId?: string }).partnerId = token.partnerId;
      }
      return session;
    }
  },
  secret: process.env.NEXTAUTH_SECRET,
  pages: {
    signIn: "/login",
  }
};
