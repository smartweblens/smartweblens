import { NextResponse } from "next/server";

const ADMIN_HOSTS = new Set(["admin.smartweblens.in", "admin.localhost"]);

function isAdminSubdomain(hostHeader) {
  const host = String(hostHeader || "")
    .split(":")[0]
    .trim()
    .toLowerCase();
  return ADMIN_HOSTS.has(host);
}

export function proxy(request) {
  const host = request.headers.get("host") || "";
  if (!isAdminSubdomain(host)) {
    return NextResponse.next();
  }

  const { pathname } = request.nextUrl;

  // Keep API routes and static files untouched
  if (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next/") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  let response;

  // Clean duplicate /swladmin prefix on the admin subdomain
  if (pathname === "/swladmin") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    response = NextResponse.redirect(url, 308);
  } else if (pathname.startsWith("/swladmin/")) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice("/swladmin".length) || "/";
    response = NextResponse.redirect(url, 308);
  } else if (pathname === "/") {
    // admin.smartweblens.in/ -> /swladmin
    const url = request.nextUrl.clone();
    url.pathname = "/swladmin";
    response = NextResponse.rewrite(url);
  } else if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
    // admin.smartweblens.in/dashboard -> /swladmin/dashboard
    const url = request.nextUrl.clone();
    url.pathname = `/swladmin${pathname}`;
    response = NextResponse.rewrite(url);
  } else {
    // Keep admin.smartweblens.in strictly for the Admin Panel only
    const url = request.nextUrl.clone();
    url.pathname = "/";
    response = NextResponse.redirect(url, 307);
  }

  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
