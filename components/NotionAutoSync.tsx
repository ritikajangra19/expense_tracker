"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { updateWithNotion, type NotionSyncResult } from "@/app/actions";
import { useFeedback } from "./Feedback";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What changed in paisa because of Notion, in a sentence, or null when nothing did. */
export function notionChangeSummary(r: NotionSyncResult) {
  const parts = [
    r.added && `${plural(r.added, "new expense", "new expenses")} added`,
    r.changed && `${plural(r.changed, "expense", "expenses")} changed`,
    r.removed && `${plural(r.removed, "expense", "expenses")} removed`,
  ].filter(Boolean);
  if (!parts.length) return null;
  const text = parts.join(", ");
  return `From Notion: ${text.charAt(0).toLowerCase() + text.slice(1)}.`;
}

// When this tab last asked, so opening several pages quickly (or React running effects twice
// in development) sends one request, not several.
let lastAsked = 0;

// Opening a page in paisa checks Notion for changes (at most every 2 minutes; the server decides).
export function NotionAutoSync() {
  const router = useRouter();
  const { toast } = useFeedback();
  useEffect(() => {
    if (Date.now() - lastAsked < 30_000) return;
    lastAsked = Date.now();
    // No cancelling on unmount: the toast and refresh still make sense after moving to another page.
    updateWithNotion(false)
      .then((result) => {
        const summary = notionChangeSummary(result);
        if (summary) toast(summary);
        // Also after any update, so a newly made Notion table's button appears.
        if (result.ran || result.reconnect) router.refresh();
      })
      .catch((error) => console.error("Checking Notion failed", error));
    // Once per page opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
