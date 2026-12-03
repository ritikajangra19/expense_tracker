import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth";
import { finishNotionSignIn } from "@/lib/notion";
import { notionScope } from "@/lib/origin";

// Notion sends the browser back here after you allow access.
export async function GET(request: NextRequest) {
  const user = await requireAuth();
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const state = params.get("state");
  if (!code || !state) redirect("/?notion=cancelled");

  let outcome = "connected";
  try {
    await finishNotionSignIn(await notionScope(user), code, state);
  } catch (error) {
    console.error("Notion sign-in failed", error);
    outcome = "failed";
  }
  redirect(`/?notion=${outcome}`);
}
