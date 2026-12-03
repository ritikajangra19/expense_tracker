"use client";

import { useEffect, useRef } from "react";
import { formatINR, type AmountStyle } from "@/lib/money";

/** Counts up to an amount in rupees. Give it a `key` of the amount so it restarts on change. */
export function CountUp({ paise, amountStyle = "full" }: { paise: number; amountStyle?: AmountStyle }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min((now - start) / 1100, 1);
      const eased = 1 - (1 - progress) ** 4;
      el.textContent = formatINR(Math.round(paise * eased), amountStyle);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [paise, amountStyle]);

  return <span ref={ref}>{formatINR(paise, amountStyle)}</span>;
}
