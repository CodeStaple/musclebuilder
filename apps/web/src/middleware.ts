import type { NextRequest } from "next/server";
import { auth0 } from "@/lib/auth0";

export async function middleware(request: NextRequest) {
  // Mounts /auth/login, /auth/logout, /auth/callback, /auth/profile and
  // /auth/access-token, and keeps the session cookie fresh on every request.
  return await auth0.middleware(request);
}

export const config = {
  matcher: [
    /*
     * Run on everything except static assets and metadata files. The Auth0
     * routes (/auth/*) are handled inside auth0.middleware().
     */
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|icon.svg|manifest.webmanifest|sw.js|images/).*)",
  ],
};
