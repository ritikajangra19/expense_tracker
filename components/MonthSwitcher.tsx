"use client";

import { useRouter } from "next/navigation";
import { DatePicker } from "./DatePicker";

/**
 * The dashboard's month picker. Choosing a month switches straight away, inside the app,
 * so the page never fully reloads (a full reload could briefly show an old copy).
 */
export function MonthSwitcher({ month }: { month: string }) {
  const router = useRouter();
  return (
    <DatePicker
      key={month}
      mode="month"
      label="Month"
      hideLabel
      defaultValue={month}
      className="min-w-0 flex-1 sm:w-56 sm:flex-none"
      onChange={(next) => next && router.push(`/?month=${next}`)}
    />
  );
}
