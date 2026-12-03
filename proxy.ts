import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";

// First line of defence. Pages and actions check the session again themselves.
export function proxy(request: NextRequest) {
  if (verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value) !== null) return NextResponse.next();
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  // login and signup are open to everyone.
  matcher: ["/((?!login|signup|_next/static|_next/image|favicon.ico).*)"],
};
