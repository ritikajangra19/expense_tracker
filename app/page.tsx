import Link from "next/link";
import { CategoryChart, TrendChart } from "@/components/Charts";
import { Header } from "@/components/Header";
import { requireAuth } from "@/lib/auth";
import { isValidMonth, monthLabel, todayIST } from "@/lib/dates";
import { categoryTotals, monthlyTotals } from "@/lib/expenses";
import { formatINR } from "@/lib/money";

export default async function Dashboard({ searchParams }: PageProps<"/">) {
  await requireAuth();
  const params = await searchParams;
  const month =
    typeof params.month === "string" && isValidMonth(params.month) ? params.month : todayIST().slice(0, 7);
  const [categories, trend] = await Promise.all([categoryTotals(month), monthlyTotals(month)]);

  const total = categories.reduce((sum, c) => sum + c.totalPaise, 0);
  const count = categories.reduce((sum, c) => sum + c.count, 0);
  const stats = [
    { label: `Spent in ${monthLabel(month)}`, value: formatINR(total) },
    { label: "Expenses", value: String(count) },
    { label: "Top category", value: categories[0]?.category ?? "None" },
  ];

  return (
    <main className="mx-auto max-w-3xl px-4 py-6">
      <Header />
      <form className="mb-4 flex items-end gap-3" action="/">
        <label className="text-sm">
          Month
          <input className="field" type="month" name="month" defaultValue={month} key={month} required />
        </label>
        <button className="button-primary">Show</button>
      </form>

      <section className="grid gap-3 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="card">
            <p className="text-sm text-muted">{s.label}</p>
            <p className="text-2xl font-semibold tabular-nums">{s.value}</p>
          </div>
        ))}
      </section>

      <section className="card mt-4">
        <h2 className="mb-3 font-semibold">By category</h2>
        {categories.length ? (
          <CategoryChart data={categories.map((c) => ({ label: c.category, totalPaise: c.totalPaise }))} />
        ) : (
          <p className="text-muted">
            No expenses this month. <Link href="/expenses" className="text-accent">Add one</Link>.
          </p>
        )}
      </section>

      <section className="card mt-4">
        <h2 className="mb-3 font-semibold">Last 6 months</h2>
        <TrendChart data={trend.map((t) => ({ label: monthLabel(t.month), totalPaise: t.totalPaise }))} />
      </section>
    </main>
  );
}
