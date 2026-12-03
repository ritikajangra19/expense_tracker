"use client";

import { useId, useState } from "react";
import { dateLabel, monthLabel, todayIST } from "@/lib/dates";
import { FieldError } from "./FieldError";
import { usePopover } from "./usePopover";

// The app's own calendar, used for every date and month field so it matches both themes.
// mode "day" picks a date (YYYY-MM-DD); mode "month" picks a month (YYYY-MM).
// With `name` it also works inside a normal <form>, through a hidden input.

type View = "year" | "month" | "day";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const FIRST_YEAR = 2000;
const pad = (n: number) => String(n).padStart(2, "0");

type Props = {
  mode: "day" | "month";
  label: string;
  hideLabel?: boolean;
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Shows "Clear" and allows an empty value (for filters). */
  clearable?: boolean;
  placeholder?: string;
  className?: string;
  /** A message shown under the field when it needs fixing. */
  error?: string;
};

export function DatePicker({ mode, label, hideLabel, name, value, defaultValue = "", onChange, clearable, placeholder, className = "", error }: Props) {
  const id = useId();
  const { open, setOpen, close, trigger, rootProps } = usePopover();
  const [inner, setInner] = useState(defaultValue);
  const current = value ?? inner;

  const today = todayIST();
  const [year, setYear] = useState(() => Number((current || today).slice(0, 4)));
  const [month, setMonth] = useState(() => Number((current || today).slice(5, 7)));
  const [view, setView] = useState<View>(mode === "day" ? "day" : "month");
  const lastYear = Number(today.slice(0, 4)) + 5;

  function openPicker() {
    const base = current || today;
    setYear(Number(base.slice(0, 4)));
    setMonth(Number(base.slice(5, 7)));
    setView(mode === "day" ? "day" : "month");
    setOpen(true);
  }

  function pick(next: string) {
    if (value === undefined) setInner(next);
    onChange?.(next);
    close();
  }

  function shiftMonth(delta: number) {
    const total = year * 12 + (month - 1) + delta;
    const nextYear = Math.floor(total / 12);
    if (nextYear < FIRST_YEAR || nextYear > lastYear) return;
    setYear(nextYear);
    setMonth((total % 12) + 1);
  }

  const shown = current ? (mode === "day" ? dateLabel(current, true) : monthLabel(current)) : (placeholder ?? (mode === "day" ? "Pick a date" : "Any month"));

  // Year view shows 12 years at a time.
  const pageStart = Math.max(FIRST_YEAR, year - (year % 12));
  const years = Array.from({ length: 12 }, (_, i) => pageStart + i).filter((y) => y <= lastYear);

  // Day view: blanks before the 1st, then the days of the month.
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const tab = (active: boolean) =>
    `flex-1 rounded-lg border px-3 py-1.5 text-sm font-semibold transition-colors ${
      active ? "border-accent bg-accent text-accent-ink" : "border-border hover:bg-soft"
    }`;
  const cell = (selected: boolean, isToday = false) =>
    `grid h-9 place-items-center rounded-lg text-sm transition-colors ${
      selected
        ? "bg-accent font-semibold text-accent-ink"
        : `hover:bg-soft ${isToday ? "font-semibold text-link ring-1 ring-inset ring-border" : ""}`
    }`;
  const arrow = "grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-soft hover:text-foreground";

  return (
    <div className={`relative text-sm ${className}`} {...rootProps}>
      <span id={`${id}-label`} className={hideLabel ? "sr-only" : undefined}>
        {label}
      </span>
      {name && <input type="hidden" name={name} value={current} />}
      <button
        ref={trigger}
        type="button"
        className={`field flex items-center justify-between gap-3 text-left ${hideLabel ? "!mt-0" : ""}`}
        aria-labelledby={`${id}-label ${id}-value`}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onClick={() => (open ? close() : openPicker())}
      >
        <span id={`${id}-value`} className={current ? undefined : "text-muted"}>
          {shown}
        </span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted" aria-hidden="true">
          <rect x="3" y="4.5" width="18" height="16.5" rx="2.5" />
          <path d="M16 2.5v4M8 2.5v4M3 10h18" />
        </svg>
      </button>
      <FieldError id={`${id}-error`} message={error} />

      {open && (
        <div role="dialog" aria-label={`Choose ${mode === "day" ? "a date" : "a month"}`} className="popover absolute left-0 top-full mt-2 w-[min(18.5rem,calc(100vw-3.5rem))]">
          <div className="flex gap-2">
            <button type="button" className={tab(view === "year")} onClick={() => setView("year")}>
              {year}
            </button>
            <button type="button" className={tab(view === "month")} onClick={() => setView("month")}>
              {MONTHS[month - 1]}
            </button>
            {mode === "day" && (
              <button type="button" className={tab(view === "day")} onClick={() => setView("day")}>
                Day
              </button>
            )}
          </div>

          {view === "year" && (
            <>
              <div className="mt-3 flex items-center justify-between">
                <button type="button" className={arrow} aria-label="Earlier years" disabled={pageStart <= FIRST_YEAR}
                  onClick={() => setYear(Math.max(FIRST_YEAR, pageStart - 12))}>
                  ‹
                </button>
                <span className="font-semibold">
                  {years[0]} – {years[years.length - 1]}
                </span>
                <button type="button" className={arrow} aria-label="Later years" disabled={pageStart + 12 > lastYear}
                  onClick={() => setYear(pageStart + 12)}>
                  ›
                </button>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {years.map((y) => (
                  <button key={y} type="button" className={cell(y === year, y === Number(today.slice(0, 4)))}
                    onClick={() => {
                      setYear(y);
                      setView("month");
                    }}>
                    {y}
                  </button>
                ))}
              </div>
            </>
          )}

          {view === "month" && (
            <>
              <div className="mt-3 flex items-center justify-between">
                <button type="button" className={arrow} aria-label="Previous year" disabled={year <= FIRST_YEAR} onClick={() => setYear(year - 1)}>
                  ‹
                </button>
                <span className="font-semibold">{year}</span>
                <button type="button" className={arrow} aria-label="Next year" disabled={year >= lastYear} onClick={() => setYear(year + 1)}>
                  ›
                </button>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {MONTHS.map((m, i) => {
                  const key = `${year}-${pad(i + 1)}`;
                  return (
                    <button key={m} type="button"
                      className={cell(mode === "month" ? current === key : i + 1 === month, key === today.slice(0, 7))}
                      aria-label={monthLabel(key)}
                      onClick={() => {
                        if (mode === "month") return pick(key);
                        setMonth(i + 1);
                        setView("day");
                      }}>
                      {m}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {view === "day" && (
            <>
              <div className="mt-3 flex items-center justify-between">
                <button type="button" className={arrow} aria-label="Previous month" onClick={() => shiftMonth(-1)}>
                  ‹
                </button>
                <span className="font-semibold">{monthLabel(`${year}-${pad(month)}`)}</span>
                <button type="button" className={arrow} aria-label="Next month" onClick={() => shiftMonth(1)}>
                  ›
                </button>
              </div>
              <div className="mt-2 grid grid-cols-7 gap-1 text-center">
                {WEEKDAYS.map((d, i) => (
                  <span key={i} className="py-1 text-xs font-semibold text-muted" aria-hidden="true">
                    {d}
                  </span>
                ))}
                {Array.from({ length: firstWeekday }, (_, i) => (
                  <span key={`blank-${i}`} />
                ))}
                {Array.from({ length: daysInMonth }, (_, i) => {
                  const key = `${year}-${pad(month)}-${pad(i + 1)}`;
                  return (
                    <button key={key} type="button" className={cell(current === key, key === today)}
                      aria-label={dateLabel(key, true)} aria-pressed={current === key} onClick={() => pick(key)}>
                      {i + 1}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
            {clearable ? (
              <button type="button" className="button-ghost button-sm" onClick={() => pick("")}>
                Clear
              </button>
            ) : (
              <span />
            )}
            <button type="button" className="button-ghost button-sm"
              onClick={() => pick(mode === "day" ? today : today.slice(0, 7))}>
              {mode === "day" ? "Today" : "This month"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
