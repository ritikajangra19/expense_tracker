import "server-only";
import { query } from "./db";
import { decoyHash, hashPassword, verifyPassword } from "./password";

export type User = { id: number; email: string };

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** Creates an account. Returns null when the email is already taken. */
export async function createUser(email: string, password: string): Promise<User | null> {
  const rows = await query<User>(
    `INSERT INTO users (email, password_hash) VALUES ($1, $2)
     ON CONFLICT (email) DO NOTHING RETURNING id, email`,
    [normalizeEmail(email), await hashPassword(password)],
  );
  const user = rows[0] ?? null;
  if (user && isOwnerEmail(user.email)) await claimUnownedData(user.id);
  return user;
}

/** The person with this email and password, or null. Takes as long whether or not the email exists. */
export async function findUserByLogin(email: string, password: string): Promise<User | null> {
  const rows = await query<User & { hash: string }>(
    `SELECT id, email, password_hash AS hash FROM users WHERE email = $1`,
    [normalizeEmail(email)],
  );
  const row = rows[0];
  const ok = await verifyPassword(password, row?.hash ?? (await decoyHash()));
  return row && ok ? { id: row.id, email: row.email } : null;
}

export async function getUser(id: number): Promise<User | null> {
  const rows = await query<User>(`SELECT id, email FROM users WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

function isOwnerEmail(email: string) {
  const owner = normalizeEmail(process.env.OWNER_EMAIL ?? "");
  return owner !== "" && owner === email;
}

/**
 * Data from before accounts existed has no owner. The account created with OWNER_EMAIL
 * takes it over, including the Notion connection stored as "<site>|<name>".
 */
export async function claimUnownedData(userId: number) {
  await query(`UPDATE expenses SET user_id = $1 WHERE user_id IS NULL`, [userId]);
  await query(`UPDATE budgets SET user_id = $1 WHERE user_id IS NULL`, [userId]);
  await query(
    `UPDATE notion_auth
     SET key = split_part(key, '|', 1) || '|u' || $1 || '|' || split_part(key, '|', 2)
     WHERE array_length(string_to_array(key, '|'), 1) = 2 AND split_part(key, '|', 2) <> 'client'`,
    [String(userId)],
  );
}
