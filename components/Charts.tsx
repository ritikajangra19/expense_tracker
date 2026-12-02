"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatINR } from "@/lib/money";

type Point = { label: string; totalPaise: number };

const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });
const tick = { fill: "var(--muted)", fontSize: 12 };
const tooltip = (
  <Tooltip
    cursor={{ fill: "var(--border)", opacity: 0.4 }}
    contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8 }}
    formatter={(value) => [formatINR(Number(value)), "Spent"]}
  />
);
const rupeeTick = (paise: number) => `₹${compact.format(paise / 100)}`;

export function CategoryChart({ data }: { data: Point[] }) {
  return (
    <ResponsiveContainer width="100%" height={data.length * 40 + 40}>
      <BarChart data={data} layout="vertical" margin={{ right: 16 }}>
        <CartesianGrid horizontal={false} stroke="var(--border)" />
        <XAxis type="number" tick={tick} tickFormatter={rupeeTick} />
        <YAxis type="category" dataKey="label" width={100} tick={tick} />
        {tooltip}
        <Bar dataKey="totalPaise" fill="var(--accent)" radius={[0, 4, 4, 0]} maxBarSize={24} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TrendChart({ data }: { data: Point[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="label" tick={tick} />
        <YAxis tick={tick} tickFormatter={rupeeTick} width={60} />
        {tooltip}
        <Bar dataKey="totalPaise" fill="var(--accent)" radius={[4, 4, 0, 0]} maxBarSize={48} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
