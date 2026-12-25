import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { createServerClient } from "@supabase/ssr";
import { AR_REAL_ROUTES, AR_REWRITE_ROUTES } from "@/lib/config/i18n";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isArabic = pathname === "/ar" || pathname.startsWith("/ar/");
  const strippedPath = isArabic ? (pathname === "/ar" ? "/" : pathname.slice(3)) : pathname;

  if (isArabic && !AR_REAL_ROUTES.includes(strippedPath) && !AR_REWRITE_ROUTES.includes(strippedPath)) {
    // No Arabic content for this path — send visitors to the English page
    // instead of serving an identical duplicate under /ar (was a big
    // duplicate-content signal across the whole site).
    return NextResponse.redirect(new URL(strippedPath, request.url), 301);
  }

  // None of the /ar-available routes are auth-protected, so the admin/customer
  // checks below only ever need to apply to plain (non-/ar) paths.
  const isAdminRoute = !isArabic && pathname.startsWith('/admin') && pathname !== '/admin/login';
  const isCustomerRoute = !isArabic && (pathname.startsWith('/customer') || pathname.startsWith('/dashboard'));
  const isAdminApiRoute = !isArabic && pathname.startsWith('/api/admin');
  const isVendorRoute = !isArabic && pathname.startsWith('/vendor') && pathname !== '/vendor/login';
  const isVendorApiRoute = !isArabic && pathname.startsWith('/api/vendor');
  // Future suppliers (cost-only portal). Asim's /vendor rules above are unchanged.
  const isSupplierRoute = !isArabic && pathname.startsWith('/supplier') && pathname !== '/supplier/login';
  const isSupplierApiRoute = !isArabic && pathname.startsWith('/api/supplier');

  if (isAdminRoute || isCustomerRoute || isAdminApiRoute || isVendorRoute || isVendorApiRoute || isSupplierRoute || isSupplierApiRoute) {
    const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });

    if (!token) {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const loginUrl = isAdminRoute ? '/admin/login' : isVendorRoute ? '/vendor/login' : isSupplierRoute ? '/supplier/login' : '/login';
      const url = new URL(loginUrl, request.url);
      // Path only: behind the Hostinger proxy request.url carries an internal host.
      url.searchParams.set('callbackUrl', pathname + request.nextUrl.search);
      return NextResponse.redirect(url);
    }

    if ((isAdminRoute || isAdminApiRoute) && token.role !== 'ADMIN') {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      return NextResponse.redirect(new URL('/', request.url));
    }

    if ((isVendorRoute || isVendorApiRoute) && token.role !== 'VENDOR' && token.role !== 'ADMIN') {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      return NextResponse.redirect(new URL('/vendor/login', request.url));
    }

    // Supplier area is SUPPLIER-only (an admin has no partner id, so there is nothing to show them there).
    if ((isSupplierRoute || isSupplierApiRoute) && (token.role !== 'SUPPLIER' || !token.partnerId)) {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      return NextResponse.redirect(new URL('/supplier/login', request.url));
    }

    if (isCustomerRoute && token.role !== 'CUSTOMER' && token.role !== 'ADMIN') {
      return NextResponse.redirect(new URL('/', request.url));
    }
  }

  // Only the noindex utility pages still need an internal rewrite; the
  // indexable pages (AR_REAL_ROUTES) have real files under app/ar/*.
  // x-locale is forwarded as a request header (not just a response cookie) so
  // the root layout can set <html lang/dir> correctly on the very first
  // request — a cookie alone wouldn't exist yet on that first visit.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-locale", isArabic ? "ar" : "en");

  let response: NextResponse;
  if (isArabic && AR_REWRITE_ROUTES.includes(strippedPath)) {
    const url = request.nextUrl.clone();
    url.pathname = strippedPath;
    response = NextResponse.rewrite(url, { request: { headers: requestHeaders } });
  } else {
    response = NextResponse.next({ request: { headers: requestHeaders } });
  }
  if (isArabic) {
    response.cookies.set("language", "ar", { maxAge: 60 * 60 * 24 * 365, path: "/" });
  }

  // Sync Supabase Session if client variables exist
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
  if (supabaseUrl && supabaseAnonKey) {
    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            response.cookies.set(name, value, options);
          });
        }
      }
    });
    void supabase.auth.getUser();
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico).*)",
    "/api/admin/:path*",
    "/api/vendor/:path*",
    "/api/supplier/:path*"
  ],
};
