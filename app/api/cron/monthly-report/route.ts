import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { addMonths, todayIST } from "@/lib/dates";
import { isNotionConnected, notionSettings, usersWithNotion } from "@/lib/notion";
import { saveMonthReport } from "@/lib/notion-reports";

// Vercel calls this on the 1st of each month (see vercel.json) and saves last month's
// report to Notion for the live site. Only Vercel knows CRON_SECRET, so only it can call this.
function fromVercel(request: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  if (secret.length < 16) return false;
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(request.headers.get("authorization") ?? ""), hash(`Bearer ${secret}`));
}

export async function GET(request: Request) {
  if (!fromVercel(request)) return new NextResponse("Unauthorized", { status: 401 });

  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.APP_URL?.replace(/^https?:\/\//, "");
  if (!host) return NextResponse.json({ skipped: "The production address is unknown." });
  const origin = `https://${host.replace(/\/$/, "")}`;

  const month = addMonths(todayIST().slice(0, 7), -1);
  // Each person with Notion connected and the automatic save on gets their own report.
  let saved = 0;
  let failed = 0;
  for (const userId of await usersWithNotion(origin)) {
    const scope = { origin, userId };
    if (!(await isNotionConnected(scope)) || (await notionSettings.get<boolean>(scope, "auto")) === false) continue;
    try {
      await saveMonthReport(scope, month);
      saved++;
    } catch (error) {
      console.error(`Automatic monthly report failed for user ${userId}`, error);
      failed++;
    }
  }
  return NextResponse.json({ month, saved, failed }, { status: failed ? 500 : 200 });
}
