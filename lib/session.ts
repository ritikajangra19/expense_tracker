// Signed login cookie naming the signed-in person. No framework imports, so the proxy and the tests can use it.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "session";
export const SESSION_SECONDS = 60 * 60 * 24 * 7;

function secret() {
  const value = process.env.SESSION_SECRET ?? "";
  // Fail closed: a weak or missing secret never allows a login.
  return value.length >= 32 ? value : null;
}

export function isConfigured() {
  return secret() !== null;
}

function safeEqual(a: string, b: string) {
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(a), hash(b));
}

function sign(payload: string, key: string) {
  return createHmac("sha256", key).update(`session:${payload}`).digest("base64url");
}

/** Token format: "<user id>.<expiry in seconds>.<signature>". */
export function createSessionToken(userId: number, now = Date.now()) {
  const key = secret();
  if (!key) throw new Error("SESSION_SECRET is missing or too short.");
  const payload = `${userId}.${Math.floor(now / 1000) + SESSION_SECONDS}`;
  return `${payload}.${sign(payload, key)}`;
}

/** The signed-in person's id, or null for a missing, forged or expired token. */
export function verifySessionToken(token: string | undefined, now = Date.now()): number | null {
  const key = secret();
  if (!key || !token) return null;
  const [id, expires, signature, extra] = token.split(".");
  if (!id || !expires || !signature || extra !== undefined) return null;
  if (!safeEqual(signature, sign(`${id}.${expires}`, key))) return null;
  const userId = Number(id);
  if (!Number.isInteger(userId) || userId <= 0 || Number(expires) <= now / 1000) return null;
  return userId;
}
