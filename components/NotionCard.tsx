"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { connectNotion, disconnectNotionAction, updateWithNotion } from "@/app/actions";
import { useFeedback } from "./Feedback";
import { notionChangeSummary } from "./NotionAutoSync";

const NOTICES: Record<string, { text: string; bad?: boolean }> = {
  connected: { text: "Notion is connected. Your expenses are being added to a new Notion table now." },
  failed: { text: "Connecting to Notion failed. Try again.", bad: true },
  cancelled: { text: "Notion was not connected." },
};

type Props = { connected: boolean; tableUrl?: string; notice?: string };

export function NotionCard({ connected, tableUrl, notice }: Props) {
  const router = useRouter();
  const { confirm, toast } = useFeedback();
  const [updating, startUpdate] = useTransition();
  const [disconnecting, startDisconnect] = useTransition();
  const [problem, setProblem] = useState<string>();
  const [skipped, setSkipped] = useState(0);
  const [newUrl, setUrl] = useState<string>();
  const url = newUrl ?? tableUrl;
  const shown = notice ? NOTICES[notice] : undefined;

  function updateNow() {
    setProblem(undefined);
    startUpdate(async () => {
      const result = await updateWithNotion(true);
      if (result.error) {
        setProblem(result.error);
        return;
      }
      if (!result.ran) {
        toast("Notion is already being updated. Try again in a moment.");
        return;
      }
      if (result.tableUrl) setUrl(result.tableUrl);
      setSkipped(result.skipped);
      toast(notionChangeSummary(result) ?? "Everything is up to date with Notion.");
      router.refresh();
    });
  }

  async function disconnect() {
    const ok = await confirm({
      title: "Disconnect Notion?",
      message:
        "Your Notion table stays as it is. paisa stops updating it, and changes made in Notion stop showing here, until you connect again.",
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
          Connect your Notion account to keep all your expenses in a Notion table too. Add, change or delete an expense
          in either place and the other one follows.
        </p>
        {shown && <p role="status" className={`text-sm ${shown.bad ? "text-danger" : "text-muted"}`}>{shown.text}</p>}
        <form action={connectNotion}>
          <button className="button-primary">Connect Notion</button>
        </form>
      </section>
    );
  }

  return (
    <section className="card flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold">Notion</h2>
        <button type="button" className="button-ghost button-sm" onClick={disconnect} disabled={disconnecting}>
          {disconnecting ? "Disconnecting..." : "Disconnect"}
        </button>
      </div>
      {shown && <p role="status" className={`text-sm ${shown.bad ? "text-danger" : "text-muted"}`}>{shown.text}</p>}
      <p className="text-sm text-muted">
        Your expenses are kept in the &quot;paisa. expenses&quot; table in your Notion. Changes you make here show up
        there straight away. Changes you make in Notion show up here when you open paisa, or when you press Update now.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="button-primary" onClick={updateNow} disabled={updating}>
          {updating ? "Updating..." : "Update now"}
        </button>
        {url && (
          <a href={url} target="_blank" rel="noreferrer" className="button-ghost">
            Open in Notion
          </a>
        )}
      </div>
      {skipped > 0 && (
        <p role="status" className="text-sm text-muted">
          {skipped === 1 ? "1 row in Notion was" : `${skipped} rows in Notion were`} left out because each row needs a
          description, an amount and a date.
        </p>
      )}
      {problem && (
        <p role="alert" className="text-sm text-danger">
          {problem}
        </p>
      )}
    </section>
  );
}
