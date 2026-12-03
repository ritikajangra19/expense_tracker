import type { NextRequest } from "next/server";
import { currentUser } from "@/lib/auth";
import { expensesToCsv } from "@/lib/csv";
import { listExpenses } from "@/lib/expenses";
import { parseFilters } from "@/lib/filters";

export async function GET(request: NextRequest) {
  const user = await currentUser();
  if (!user) return new Response("Please log in first.", { status: 401 });
  const filters = parseFilters(Object.fromEntries(request.nextUrl.searchParams));
  const rows = await listExpenses(user.id, filters);
  return new Response(expensesToCsv(rows), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="expenses-${filters.month ?? "all"}.csv"`,
      "cache-control": "no-store",
    },
  });
}
