import { NextResponse, NextRequest } from "next/server";
import { isInBlockedSubnet } from "@/utils/ipv4";

export const config = {
  matcher: [
    "/",
    "/rust-api/:path*",
    "/login",
    "/kiosk",
    "/welcome",
    "/print",
  ],
};

const DEFAULT_FRONTEND_TO_BACKEND_URL = "http://127.0.0.1";
const DEFAULT_BACKEND_BIND_PORT = "8080";
const IPV6_IPV4_MAPPED_PREFIX = "::ffff:";
const AUTH_COOKIE_NAME = "uvm_session";

const publicPaths = ["/login", "/welcome", "/kiosk", "/api/events"];
const guestAllowedPaths = [
  "/welcome",
  "/rust-api/vouchers/rolling",
  "favicon.ico",
  "favicon.svg",
];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  let clientIp = request.headers.get("x-forwarded-for") || "";
  if (clientIp.startsWith(IPV6_IPV4_MAPPED_PREFIX)) {
    clientIp = clientIp.replace(IPV6_IPV4_MAPPED_PREFIX, "");
  }

  // Restrict guest subnetwork access
  const guestSubnet = process.env.GUEST_SUBNETWORK;
  if (guestSubnet) {
    if (
      !guestAllowedPaths.includes(pathname) &&
      isInBlockedSubnet(clientIp, guestSubnet)
    ) {
      return new NextResponse("Access denied", { status: 403 });
    }
  }

  // Auth-protected routes: redirect to /login if no session cookie
  const isPublic =
    publicPaths.some((p) => pathname === p || pathname.startsWith(p + "/")) ||
    pathname.startsWith("/rust-api/auth/") ||
    pathname.startsWith("/rust-api/vouchers/rolling") ||
    pathname.startsWith("/_next") ||
    pathname.match(/\.(svg|ico|png|jpg|js|css)$/);

  if (!isPublic) {
    const sessionCookie = request.cookies.get(AUTH_COOKIE_NAME);
    if (!sessionCookie?.value) {
      const loginUrl = new URL("/login", request.url);
      return NextResponse.redirect(loginUrl);
    }
  }

  // Proxy /rust-api/* to the Rust backend
  if (pathname.startsWith("/rust-api")) {
    const backendPath = request.nextUrl.pathname.replace(/^\/rust-api/, "/api");

    const backendUrl =
      process.env.FRONTEND_TO_BACKEND_URL || DEFAULT_FRONTEND_TO_BACKEND_URL;
    const backendPort =
      process.env.BACKEND_BIND_PORT || DEFAULT_BACKEND_BIND_PORT;

    const backendFullUrl = new URL(
      `${backendUrl}:${backendPort}${backendPath}${request.nextUrl.search}`,
    );

    const response = NextResponse.rewrite(backendFullUrl, { request });
    response.headers.set("x-forwarded-for", clientIp);
    return response;
  }

  return NextResponse.next();
}
