"use client";

import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { categoryColor, type Category } from "@/lib/categories";
import { formatINR } from "@/lib/money";

const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });
const tick = { fill: "var(--muted)", fontSize: 12 };
const rupeeTick = (paise: number) => `₹${compact.format(paise / 100)}`;

const tooltip = (
  <Tooltip
    cursor={{ fill: "var(--soft)" }}
    contentStyle={{
      background: "var(--card)",
      border: "1px solid var(--card-edge)",
      borderRadius: 12,
      color: "var(--foreground)",
    }}
    itemStyle={{ color: "var(--foreground)" }}
    labelStyle={{ color: "var(--muted)" }}
    formatter={(value) => [formatINR(Number(value)), "Spent"]}
  />
);

export function DonutChart({ data }: { data: { category: Category; totalPaise: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <PieChart>
        <Pie
          data={data}
          dataKey="totalPaise"
          nameKey="category"
          innerRadius="62%"
          outerRadius="100%"
          paddingAngle={data.length > 1 ? 3 : 0}
          cornerRadius={6}
          stroke="none"
          isAnimationActive={false}
        >
          {data.map((d) => (
            <Cell key={d.category} fill={categoryColor(d.category)} />
          ))}
        </Pie>
        {tooltip}
      </PieChart>
    </ResponsiveContainer>
  );
}

export function TrendChart({ data }: { data: { label: string; totalPaise: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="label" tick={tick} axisLine={false} tickLine={false} />
        <YAxis tick={tick} tickFormatter={rupeeTick} width={56} axisLine={false} tickLine={false} />
        {tooltip}
        <Bar dataKey="totalPaise" radius={[8, 8, 0, 0]} maxBarSize={44} isAnimationActive={false}>
          {data.map((d, i) => (
            <Cell key={d.label} fill={i === data.length - 1 ? "var(--accent)" : "var(--muted)"} fillOpacity={i === data.length - 1 ? 1 : 0.45} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
