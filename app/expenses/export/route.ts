import type { NextRequest } from "next/server";
import { expensesToCsv } from "@/lib/csv";
import { listExpenses } from "@/lib/expenses";
import { parseFilters } from "@/lib/filters";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";

export async function GET(request: NextRequest) {
  if (!verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value)) {
    return new Response("Please log in first.", { status: 401 });
  }
  const filters = parseFilters(Object.fromEntries(request.nextUrl.searchParams));
  const rows = await listExpenses(filters);
  return new Response(expensesToCsv(rows), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="expenses-${filters.month ?? "all"}.csv"`,
      "cache-control": "no-store",
    },
  });
}
