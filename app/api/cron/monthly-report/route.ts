import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { addMonths, todayIST } from "@/lib/dates";
import { isNotionConnected, notionSettings } from "@/lib/notion";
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

  if (!(await isNotionConnected(origin))) return NextResponse.json({ skipped: "Notion is not connected." });
  if ((await notionSettings.get<boolean>(origin, "auto")) === false) {
    return NextResponse.json({ skipped: "Automatic reports are turned off." });
  }

  const month = addMonths(todayIST().slice(0, 7), -1);
  try {
    const saved = await saveMonthReport(origin, month);
    return NextResponse.json({ month, updated: saved.updated });
  } catch (error) {
    console.error("Automatic monthly report failed", error);
    return NextResponse.json({ month, error: "Saving the report failed." }, { status: 500 });
  }
}
