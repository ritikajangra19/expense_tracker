import Link from "next/link";
import { CountUp } from "@/components/CountUp";
import { DonutChart, TrendChart } from "@/components/Charts";
import { ToastOnLoad } from "@/components/Feedback";
import { Header } from "@/components/Header";
import { MonthSwitcher } from "@/components/MonthSwitcher";
import { NotionCard } from "@/components/NotionCard";
import { Reveal } from "@/components/Reveal";
import { Tour } from "@/components/Tour";
import { requireAuth } from "@/lib/auth";
import { categoryColor } from "@/lib/categories";
import { addMonths, dateLabel, isValidMonth, monthLabel, monthShortLabel, todayIST } from "@/lib/dates";
import { biggestExpense, categoryTotals, listBudgets, listExpenses, monthlyTotals } from "@/lib/expenses";
import { formatINR } from "@/lib/money";
import { getAmountStyle } from "@/lib/prefs";
import { notionStatus } from "@/lib/notion";
import { notionScope } from "@/lib/origin";

function daysCounted(month: string, today: string) {
  if (month === today.slice(0, 7)) return Number(today.slice(8, 10));
  const [year, m] = month.split("-").map(Number);
  return new Date(Date.UTC(year, m, 0)).getUTCDate();
}

export default async function Dashboard({ searchParams }: PageProps<"/">) {
  const user = await requireAuth();
  const params = await searchParams;
  const today = todayIST();
  const month = typeof params.month === "string" && isValidMonth(params.month) ? params.month : today.slice(0, 7);

  const [categories, trend, recent, biggest, budgets, notion, amounts] = await Promise.all([
    categoryTotals(user.id, month),
    monthlyTotals(user.id, month),
    listExpenses(user.id, { month, limit: 5 }),
    biggestExpense(user.id, month),
    listBudgets(user.id),
    notionScope(user).then(notionStatus),
    getAmountStyle(),
  ]);
  const notice = typeof params.notion === "string" ? params.notion : undefined;

  const total = categories.reduce((sum, c) => sum + c.totalPaise, 0);
  const count = categories.reduce((sum, c) => sum + c.count, 0);
  const previous = trend[trend.length - 2].totalPaise;
  const change = previous > 0 ? Math.round(((total - previous) / previous) * 100) : null;
  const dailyAverage = Math.round(total / daysCounted(month, today));
  const spentBy = new Map(categories.map((c) => [c.category, c.totalPaise]));
  const budgetRows = [...budgets].map(([category, limit]) => ({ category, limit, spent: spentBy.get(category) ?? 0 }));

  const stats = [
    { label: "Expenses", value: String(count) },
    { label: "Daily average", value: formatINR(dailyAverage, amounts) },
    { label: "Top category", value: categories[0]?.category ?? "None" },
    { label: "Biggest expense", value: biggest ? formatINR(biggest.amountPaise, amounts) : "None", note: biggest?.description },
  ];

  return (
    <>
      {params.welcome === "1" && <ToastOnLoad text="Welcome to paisa. Your account is ready." param="welcome" />}
      <Tour start={params.welcome === "1" || params.tour === "1"} />
      <main className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-8">
        <Header />

        <section className="flex flex-col gap-6 py-4">
          <div className="rise flex items-center gap-2" data-tour="month" style={{ "--d": "0ms" } as React.CSSProperties}>
            <Link href={{ pathname: "/", query: { month: addMonths(month, -1) } }} className="button-ghost shrink-0" aria-label="Previous month">
              ←
            </Link>
            <MonthSwitcher month={month} />
            <Link href={{ pathname: "/", query: { month: addMonths(month, 1) } }} className="button-ghost shrink-0" aria-label="Next month">
              →
            </Link>
          </div>

          <div className="flex flex-col gap-2" data-tour="total">
            <p className="eyebrow rise" style={{ "--d": "80ms" } as React.CSSProperties}>
              Spent in {monthLabel(month)}
            </p>
            <h1
              className="rise font-display text-[clamp(2.75rem,11vw,6.5rem)] font-extrabold leading-none tracking-tight"
              style={{ "--d": "160ms" } as React.CSSProperties}
            >
              <CountUp key={`${total}-${amounts}`} paise={total} amountStyle={amounts} />
            </h1>
            <p className="rise max-w-md text-lg text-muted" style={{ "--d": "260ms" } as React.CSSProperties}>
              {change === null
                ? "No spending last month to compare with."
                : change === 0
                  ? "The same as last month."
                  : `${Math.abs(change)}% ${change > 0 ? "more" : "less"} than last month.`}
            </p>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-4">
          {stats.map((s, i) => (
            <Reveal key={s.label} delay={i * 80}>
              <div className="card h-full min-w-0">
                <p className="eyebrow">{s.label}</p>
                <p className="mt-2 font-display text-2xl font-bold tabular-nums [overflow-wrap:anywhere]">{s.value}</p>
                {s.note && <p className="mt-1 truncate text-sm text-muted">{s.note}</p>}
              </div>
            </Reveal>
          ))}
        </section>

        <div className="grid gap-4 lg:grid-cols-2">
          <Reveal>
            <section className="card h-full">
              <h2 className="font-display text-xl font-bold">Where it went</h2>
              {categories.length ? (
                <>
                  <DonutChart data={categories} amountStyle={amounts} />
                  <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                    {categories.map((c) => (
                      <li key={c.category} className="flex items-center gap-2 text-sm">
                        <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: categoryColor(c.category) }} />
                        <span className="flex-1">{c.category}</span>
                        <span className="tabular-nums text-muted">{Math.round((c.totalPaise / total) * 100)}%</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <div className="mt-4 flex flex-col items-start gap-3">
                  <p className="text-muted">Nothing this month yet.</p>
                  <Link href="/expenses" className="button-ghost button-sm">Add an expense</Link>
                </div>
              )}
            </section>
          </Reveal>

          <Reveal delay={100}>
            <section className="card h-full">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-xl font-bold">Budgets</h2>
                <Link href="/budgets" className="button-ghost button-sm">
                  Edit budgets
                </Link>
              </div>
              {budgetRows.length ? (
                <ul className="mt-4 space-y-4">
                  {budgetRows.map(({ category, limit, spent }) => {
                    const ratio = spent / limit;
                    const state = ratio > 1 ? "over" : ratio >= 0.8 ? "close" : "ok";
                    return (
                      <li key={category}>
                        <div className="flex justify-between text-sm">
                          <span className="font-medium">{category}</span>
                          <span className={`tabular-nums ${state === "over" ? "text-danger" : state === "close" ? "text-warn" : "text-muted"}`}>
                            {formatINR(spent, amounts)} of {formatINR(limit, amounts)}
                            {state === "over" && " (over)"}
                          </span>
                        </div>
                        <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-soft" role="progressbar" aria-label={`${category} budget used`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(Math.round(ratio * 100), 100)}>
                          <div
                            className="bar-grow h-full rounded-full"
                            style={{
                              width: `${Math.min(ratio, 1) * 100}%`,
                              background: state === "over" ? "var(--danger)" : state === "close" ? "var(--warn)" : "var(--accent)",
                            }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-4 text-muted">Set a monthly limit per category and track it here.</p>
              )}
            </section>
          </Reveal>
        </div>

        <Reveal>
          <section className="card">
            <h2 className="font-display text-xl font-bold">Last 6 months</h2>
            <div className="mt-3">
              <TrendChart
                amountStyle={amounts}
                data={trend.map((t, i) => ({
                  label: monthShortLabel(t.month, i === 0 || t.month.endsWith("-01")),
                  name: monthLabel(t.month),
                  totalPaise: t.totalPaise,
                }))}
              />
            </div>
          </section>
        </Reveal>

        <Reveal>
          <section className="card">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-xl font-bold">Latest</h2>
              <Link href={{ pathname: "/expenses", query: { month } }} className="button-ghost button-sm">
                See all
              </Link>
            </div>
            {recent.length ? (
              <ul className="mt-3 divide-y divide-border">
                {recent.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 py-3">
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: categoryColor(e.category) }} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{e.description}</p>
                      <p className="text-xs text-muted">{e.category} · {dateLabel(e.spentOn)}</p>
                    </div>
                    <p className="tabular-nums font-semibold">{formatINR(e.amountPaise, amounts)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-muted">No expenses in {monthLabel(month)}.</p>
            )}
          </section>
        </Reveal>

        <div data-tour="notion">
          <Reveal>
            <NotionCard {...notion} notice={notice} />
          </Reveal>
        </div>
      </main>
    </>
  );
}
