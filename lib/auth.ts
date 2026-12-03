import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { SESSION_COOKIE, verifySessionToken } from "./session";
import { getUser, type User } from "./users";

/** The signed-in person, or null. Looked up once per request. */
export const currentUser = cache(async (): Promise<User | null> => {
  const userId = verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value);
  return userId === null ? null : getUser(userId);
});

/**
 * Call at the top of every protected page, route and server action, and pass `user.id`
 * to every data function so each person only ever reaches their own data.
 */
export async function requireAuth(): Promise<User> {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}
