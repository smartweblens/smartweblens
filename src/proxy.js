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
  const { pathname } = request.nextUrl;

  // Keep API routes and static files untouched
  if (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next/") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  // Block direct /swladmin URL access everywhere (both main domain and subdomain)
  if (pathname === "/swladmin" || pathname.startsWith("/swladmin/")) {
    return new NextResponse("Not Found", {
      status: 404,
      headers: { "X-Robots-Tag": "noindex, nofollow" },
    });
  }

  if (!isAdminSubdomain(host)) {
    return NextResponse.next();
  }

  let response;

  if (pathname === "/") {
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
