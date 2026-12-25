import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// One-time admin setup route.
// Call GET /api/setup-admin with header `x-setup-secret: <NEXTAUTH_SECRET>` (query-string secrets removed
// 2026-11-22 — they leak into server/proxy logs and browser history).
// This route auto-disables once an admin already exists.
export async function GET(request: NextRequest) {
  const secret = process.env.NEXTAUTH_SECRET;
  const provided = request.headers.get("x-setup-secret");
  if (!secret || provided !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const email = process.env.ADMIN_EMAIL;
  const name = "Admin";

  if (!email) {
    return NextResponse.json({ error: "ADMIN_EMAIL is not set in .env" }, { status: 500 });
  }

  const existing = await prisma.user.findFirst({ where: { role: "ADMIN" } });
  if (existing) {
    return NextResponse.json({
      message: "Admin account already exists.",
      email: existing.email,
    });
  }

  const admin = await prisma.user.create({
    data: {
      name,
      email,
      role: "ADMIN",
    },
  });

  return NextResponse.json({
    success: true,
    message: "Admin account created successfully.",
    email: admin.email,
  });
}
