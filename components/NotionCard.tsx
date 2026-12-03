"use client";

import { useState, useTransition } from "react";
import {
  connectNotion,
  disconnectNotionAction,
  importFromNotion,
  saveMonthToNotion,
  setAutoMonthly,
  type NotionImportResult,
  type NotionSaveResult,
} from "@/app/actions";
import { parseNotionLink } from "@/lib/notion-import-map";
import { notionLinkProblem } from "@/lib/validation";
import { useFeedback } from "./Feedback";
import { FieldError, focusFirstInvalid } from "./FieldError";

const NOTICES: Record<string, { text: string; bad?: boolean }> = {
  connected: { text: "Notion is connected." },
  failed: { text: "Connecting to Notion failed. Try again.", bad: true },
  cancelled: { text: "Notion was not connected." },
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function importSummary(r: NotionImportResult) {
  const parts = [r.added ? `Added ${plural(r.added, "expense", "expenses")}.` : "No new expenses to add."];
  if (r.alreadyIn) parts.push(`${plural(r.alreadyIn, "row was", "rows were")} already added before.`);
  if (r.skipped) parts.push(`${plural(r.skipped, "row was", "rows were")} skipped: each needs a name, an amount and a date.`);
  if (r.more) parts.push("Only the first 100 rows were checked.");
  return parts.join(" ");
}

type Props = {
  connected: boolean;
  reportsUrl?: string;
  autoMonthly: boolean;
  importLink?: string;
  month: string;
  monthName: string;
  notice?: string;
};

export function NotionCard({ connected, reportsUrl, autoMonthly, importLink, month, monthName, notice }: Props) {
  const { confirm, toast } = useFeedback();
  const [saving, startSave] = useTransition();
  const [importing, startImport] = useTransition();
  const [disconnecting, startDisconnect] = useTransition();
  const [, startToggle] = useTransition();
  const [saved, setSaved] = useState<NotionSaveResult>();
  const [imported, setImported] = useState<NotionImportResult>();
  const [autoProblem, setAutoProblem] = useState(false);
  const [linkError, setLinkError] = useState<string>();
  const shown = notice ? NOTICES[notice] : undefined;
  const tableUrl = saved?.tableUrl ?? reportsUrl;

  function save() {
    setSaved(undefined);
    startSave(async () => {
      const result = await saveMonthToNotion(month);
      setSaved(result);
      if (result.saved) toast(result.updated ? `${monthName} summary updated in Notion.` : `${monthName} summary saved to Notion.`);
    });
  }

  function checkLink(value: string) {
    return notionLinkProblem(value, parseNotionLink(value) !== null) ?? undefined;
  }

  function bringIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setImported(undefined);
    const problem = checkLink(String(form.get("link") ?? ""));
    setLinkError(problem);
    if (problem) return focusFirstInvalid(formElement);
    startImport(async () => {
      const result = await importFromNotion(form);
      setImported(result);
      if (!result.error) toast(result.added ? `Added ${plural(result.added, "expense", "expenses")} from Notion.` : "No new expenses to add.");
    });
  }

  async function disconnect() {
    const ok = await confirm({
      title: "Disconnect Notion?",
      message: "Your pages in Notion stay as they are. The app just stops saving to Notion until you connect again.",
      confirmLabel: "Disconnect",
      danger: true,
    });
    if (!ok) return;
    startDisconnect(async () => {
      try {
        await disconnectNotionAction();
        toast("Notion disconnected.");
      } catch (error) {
        console.error("Disconnecting Notion failed", error);
        toast("Couldn't disconnect Notion. Please try again.", { bad: true });
      }
    });
  }

  if (!connected) {
    return (
      <section className="card flex flex-col gap-4">
        <h2 className="font-display text-xl font-bold">Notion</h2>
        <p className="text-muted">
          Connect your Notion account to keep a summary of each month there, and to add expenses you&apos;ve noted
          down in Notion. You choose which pages the app can use.
        </p>
        {shown && <p role="status" className={`text-sm ${shown.bad ? "text-danger" : "text-muted"}`}>{shown.text}</p>}
        <form action={connectNotion}>
          <button className="button-primary">Connect Notion</button>
        </form>
      </section>
    );
  }

  return (
    <section className="card flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold">Notion</h2>
        <button type="button" className="button-ghost button-sm" onClick={disconnect} disabled={disconnecting}>
          {disconnecting ? "Disconnecting..." : "Disconnect"}
        </button>
      </div>
      {shown && !saved && !imported && (
        <p role="status" className={`text-sm ${shown.bad ? "text-danger" : "text-muted"}`}>{shown.text}</p>
      )}

      <div className="flex flex-col gap-3">
        <h3 className="font-semibold">Monthly summary</h3>
        <p className="text-sm text-muted">
          Saves this month&apos;s total, top category and budgets as one row in a Notion table. Saving the same month
          again updates that row.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="button-primary" onClick={save} disabled={saving}>
            {saving ? "Saving..." : `Save ${monthName} summary`}
          </button>
          {tableUrl && (
            <a href={tableUrl} target="_blank" rel="noreferrer" className="button-ghost">
              Open in Notion
            </a>
          )}
        </div>
        {saved?.error && (
          <p role="alert" className="text-sm text-danger">
            {saved.error}
          </p>
        )}
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            className="mt-0.5"
            defaultChecked={autoMonthly}
            onChange={(e) => {
              const box = e.currentTarget;
              const on = box.checked;
              setAutoProblem(false);
              startToggle(async () => {
                try {
                  await setAutoMonthly(on);
                  toast(on ? "Automatic monthly save is on." : "Automatic monthly save is off.");
                } catch (error) {
                  console.error("Changing the automatic save failed", error);
                  box.checked = !on;
                  setAutoProblem(true);
                }
              });
            }}
          />
          <span>
            <span className="font-medium">Save each month automatically</span>
            <span className="block text-muted">On the 1st of every month, last month&apos;s summary is saved for you.</span>
          </span>
        </label>
        {autoProblem && (
          <p role="alert" className="text-sm text-danger">
            Couldn&apos;t change this. Please try again.
          </p>
        )}
      </div>

      <hr className="border-border" />

      <form onSubmit={bringIn} noValidate className="flex flex-col gap-3">
        <h3 className="font-semibold">Add expenses from Notion</h3>
        <p className="text-sm text-muted">
          Keep a list of expenses in a Notion table? Paste the table&apos;s link and the new ones are added here. Each row
          needs a name, an amount and a date. Rows added before are never added twice.
        </p>
        <div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-56 flex-1 text-sm">
              Notion table link
              <input className="field" name="link" defaultValue={importLink} placeholder="https://www.notion.so/..."
                aria-invalid={linkError ? true : undefined}
                aria-describedby={linkError ? "notion-link-error" : undefined}
                onChange={(e) => linkError && setLinkError(checkLink(e.target.value))} />
            </label>
            <button className="button-primary" disabled={importing}>
              {importing ? "Adding..." : "Add expenses"}
            </button>
          </div>
          <FieldError id="notion-link-error" message={linkError} />
        </div>
        {imported && (
          <p role={imported.error ? "alert" : "status"} className={`text-sm ${imported.error ? "text-danger" : "text-muted"}`}>
            {imported.error ?? importSummary(imported)}
          </p>
        )}
      </form>
    </section>
  );
}
