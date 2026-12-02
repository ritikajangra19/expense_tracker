"use client";

import { useEffect, useRef, useState } from "react";
import type { Category } from "@/lib/categories";
import type { CategorizeRequest, CategorizeResponse } from "@/lib/categorizer.worker";

type Suggestion = { status: "idle" | "loading" | "ready" | "failed"; category?: Category };

export function useCategorySuggestion(text: string, enabled: boolean): Suggestion {
  const worker = useRef<Worker | null>(null);
  const latest = useRef(0);
  const [result, setResult] = useState<{ text: string; category?: Category; failed?: boolean }>();
  const query = text.trim();
  const active = enabled && query.length >= 3;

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
    const timer = setTimeout(() => {
      try {
        worker.current ??= new Worker(new URL("../lib/categorizer.worker.ts", import.meta.url), { type: "module" });
      } catch {
        setResult({ text: query, failed: true });
        return;
      }
      worker.current.onerror = () => setResult({ text: query, failed: true });
      worker.current.onmessage = (event: MessageEvent<CategorizeResponse>) => {
        const data = event.data;
        if (data.id !== latest.current) return;
        setResult("error" in data ? { text: query, failed: true } : { text: query, category: data.category });
      };
      worker.current.postMessage({ id, text: query } satisfies CategorizeRequest);
    }, 400);
    return () => clearTimeout(timer);
  }, [query, active]);

  if (!active) return { status: "idle" };
  if (result?.text !== query) return { status: "loading" };
  return result.failed ? { status: "failed" } : { status: "ready", category: result.category };
}
