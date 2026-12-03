import "server-only";
import { headers } from "next/headers";

/** The site address the browser used, e.g. http://localhost:3000 or https://my-app.vercel.app. */
export async function requestOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  const proto = local ? "http" : "https";
  return `${proto}://${host}`;
}

/** Whose Notion to use: this site address plus the signed-in person. */
export async function notionScope(user: { id: number }) {
  return { origin: await requestOrigin(), userId: user.id };
}
