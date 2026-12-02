// Signed login cookie. No framework imports, so the proxy and the tests can use it.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "session";
export const SESSION_SECONDS = 60 * 60 * 24 * 7;

function config() {
  const password = process.env.APP_PASSWORD ?? "";
  const secret = process.env.SESSION_SECRET ?? "";
  // Fail closed: weak or missing settings never allow a login.
  return password.length >= 8 && secret.length >= 32 ? { password, secret } : null;
}

export function isConfigured() {
  return config() !== null;
}

function safeEqual(a: string, b: string) {
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(a), hash(b));
}

export function checkPassword(attempt: string) {
  const c = config();
  return c !== null && safeEqual(attempt, c.password);
}

// The password is part of the signature, so changing it logs out old sessions.
function sign(expires: string, c: { password: string; secret: string }) {
  return createHmac("sha256", c.secret).update(`${expires}.${c.password}`).digest("base64url");
}

export function createSessionToken(now = Date.now()) {
  const c = config();
  if (!c) throw new Error("APP_PASSWORD or SESSION_SECRET is missing or too short.");
  const expires = String(Math.floor(now / 1000) + SESSION_SECONDS);
  return `${expires}.${sign(expires, c)}`;
}

export function verifySessionToken(token: string | undefined, now = Date.now()) {
  const c = config();
  if (!c || !token) return false;
  const [expires, signature, extra] = token.split(".");
  if (!expires || !signature || extra !== undefined) return false;
  return safeEqual(signature, sign(expires, c)) && Number(expires) > now / 1000;
}
