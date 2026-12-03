"use client";

import { useState, useTransition } from "react";
import { connectNotion, disconnectNotionAction, saveMonthToNotion, type NotionSaveResult } from "@/app/actions";

const NOTICES: Record<string, { text: string; bad?: boolean }> = {
  connected: { text: "Notion is connected." },
  failed: { text: "Connecting to Notion failed. Try again.", bad: true },
  cancelled: { text: "Notion was not connected.", bad: true },
};

export function NotionCard({ connected, month, monthName, notice }: {
  connected: boolean;
  month: string;
  monthName: string;
  notice?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<NotionSaveResult>();
  const shown = notice ? NOTICES[notice] : undefined;

  function save() {
    setResult(undefined);
    startTransition(async () => setResult(await saveMonthToNotion(month)));
  }

  return (
    <section className="card flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-bold">Notion report</h2>
        {connected && (
          <form action={disconnectNotionAction}>
            <button className="text-sm font-semibold text-link underline">Disconnect</button>
          </form>
        )}
      </div>
      <p className="text-muted">
        {connected
          ? `Save a summary of ${monthName} (totals, categories and budgets) as a private page in your Notion.`
          : "Connect your Notion to save monthly reports there. The app uses Notion's own MCP server; you choose what it may access on Notion's page."}
      </p>
      {shown && !result && (
        <p role="status" className={`text-sm ${shown.bad ? "text-danger" : "text-muted"}`}>{shown.text}</p>
      )}
      {connected ? (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="button-primary" onClick={save} disabled={pending}>
            {pending ? "Saving..." : `Save ${monthName} to Notion`}
          </button>
          <p aria-live="polite" className={`text-sm ${result?.error ? "text-danger" : "text-muted"}`}>
            {result?.error}
            {result?.saved && (
              result.url ? (
                <>Saved. <a href={result.url} target="_blank" rel="noreferrer" className="font-semibold text-link underline">Open in Notion</a></>
              ) : "Saved to your Notion (under Private)."
            )}
          </p>
        </div>
      ) : (
        <form action={connectNotion}>
          <button className="button-primary">Connect Notion</button>
        </form>
      )}
    </section>
  );
}
