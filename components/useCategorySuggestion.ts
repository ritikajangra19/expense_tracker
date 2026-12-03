"use client";

import { useEffect, useRef, useState } from "react";
import type { Category } from "@/lib/categories";
import type { CategorizeRequest, CategorizeResponse } from "@/lib/categorizer.worker";

type Suggestion = { status: "idle" | "loading" | "ready" | "failed"; category?: Category };

// Stop waiting after this long, so a slow or blocked download never holds up the form.
const GIVE_UP_MS = 8000;
// Id for the warm-up request sent when the page opens; real requests count up from 1.
const WARM_UP = -1;

export function useCategorySuggestion(text: string, enabled: boolean): Suggestion {
  const worker = useRef<Worker | null>(null);
  const latest = useRef(0);
  const queries = useRef(new Map<number, string>());
  const [result, setResult] = useState<{ text: string; category?: Category; failed?: boolean }>();
  const query = text.trim();
  const active = enabled && query.length >= 3;

  function getWorker() {
    if (worker.current) return worker.current;
    const w = new Worker(new URL("../lib/categorizer.worker.ts", import.meta.url), { type: "module" });
    w.onerror = () => {
      const pending = queries.current.get(latest.current);
      if (pending !== undefined) setResult({ text: pending, failed: true });
    };
    w.onmessage = (event: MessageEvent<CategorizeResponse>) => {
      const data = event.data;
      const asked = queries.current.get(data.id);
      queries.current.delete(data.id);
      // Only the newest question matters; a late answer still replaces "gave up".
      if (data.id !== latest.current || asked === undefined) return;
      setResult("error" in data ? { text: asked, failed: true } : { text: asked, category: data.category });
    };
    worker.current = w;
    return w;
  }

  // Start downloading the model as soon as the form opens, before anything is typed.
  useEffect(() => {
    if (!enabled) return;
    const timer = setTimeout(() => {
      try {
        getWorker().postMessage({ id: WARM_UP, text: "warm up" } satisfies CategorizeRequest);
      } catch {
        // Ignored: the first real request reports the problem.
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [enabled]);

  useEffect(
    () => () => {
      worker.current?.terminate();
      worker.current = null;
    },
    [],
  );

  useEffect(() => {
    // Any change makes earlier answers outdated.
    const id = ++latest.current;
    if (!active) return;
    let giveUp: ReturnType<typeof setTimeout> | undefined;
    const timer = setTimeout(() => {
      try {
        queries.current.set(id, query);
        getWorker().postMessage({ id, text: query } satisfies CategorizeRequest);
        giveUp = setTimeout(() => {
          if (latest.current === id) setResult((r) => (r?.text === query ? r : { text: query, failed: true }));
        }, GIVE_UP_MS);
      } catch {
        setResult({ text: query, failed: true });
      }
    }, 400);
    return () => {
      clearTimeout(timer);
      clearTimeout(giveUp);
    };
  }, [query, active]);

  if (!active) return { status: "idle" };
  if (result?.text !== query) return { status: "loading" };
  return result.failed ? { status: "failed" } : { status: "ready", category: result.category };
}
