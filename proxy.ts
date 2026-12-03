import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";

// First line of defence. Pages and actions check the session again themselves.
export function proxy(request: NextRequest) {
  if (verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  // api/cron checks its own secret instead of the login cookie.
  matcher: ["/((?!login|api/cron|_next/static|_next/image|favicon.ico).*)"],
};
