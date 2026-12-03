import Link from "next/link";
import { Header } from "@/components/Header";
import { requireAuth } from "@/lib/auth";

// Plain-words guide to every part of paisa. Keep it in step with the app when features change.
const SECTIONS: { title: string; points: string[] }[] = [
  {
    title: "Getting started",
    points: [
      "Your account is private. Only you can see your expenses and budgets.",
      "Add your first expense on the Expenses page. The dashboard fills in by itself.",
      "Amounts are in rupees. You can type 250 or 250.50.",
    ],
  },
  {
    title: "Adding expenses",
    points: [
      "Type what you spent on, the amount and the date, then press Add expense.",
      "paisa suggests a category from the description, like Food for \"lunch with friends\". You can always pick a different one.",
      "The first suggestion can take a few seconds while paisa gets ready. You can save without waiting.",
      "Use Edit or Delete on any row to change or remove it.",
    ],
  },
  {
    title: "Finding and downloading",
    points: [
      "On the Expenses page, filter by month, category or words in the description.",
      "Download the list you're looking at as a CSV file, which opens in Excel or Google Sheets.",
    ],
  },
  {
    title: "Dashboard",
    points: [
      "Shows the total for the month, how it compares with last month, and your daily average.",
      "\"Where it went\" splits the month by category. \"Last 6 months\" shows the trend.",
      "Use the arrows or the month button at the top to look at another month.",
    ],
  },
  {
    title: "Budgets",
    points: [
      "Set a monthly limit for any category on the Budgets page.",
      "Each bar turns amber when you've used 80% and red when you go over.",
      "Leave a limit empty (\"No limit\") if you don't want a budget for that category.",
    ],
  },
  {
    title: "Notion",
    points: [
      "Press Connect Notion on the dashboard and allow access. paisa makes a table called \"paisa. expenses\" in your Notion.",
      "Expenses you add, edit or delete in paisa show up in the table straight away.",
      "Rows you add, edit or delete in Notion come into paisa when you open paisa (it checks every couple of minutes), or straight away when you press Update now.",
      "If the same expense changed in both places, the later change wins.",
      "Rows missing a description, amount or date are left out until they're filled in.",
      "Deleting an expense in paisa moves its Notion row to Notion's Trash, so you can still get it back there.",
    ],
  },
  {
    title: "Settings",
    points: [
      "Choose how amounts look: in full, like ₹1,25,000.00, or short, like ₹1.25L. Downloads and Notion always use the full amount.",
      "Pick light, dark, or Auto to follow your device. The button at the top of every page switches quickly between light and dark.",
    ],
  },
];

export default async function HelpPage() {
  await requireAuth();

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-8">
      <Header />
      <div className="rise flex flex-col gap-4">
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Help</h1>
        <p className="text-muted">Everything paisa can do, in a few short steps. New here? The tour shows you around in under a minute.</p>
        <div>
          <Link href="/?tour=1" className="button-primary">
            Take the tour
          </Link>
        </div>
      </div>
      {SECTIONS.map((s, i) => (
        <section
          key={s.title}
          className="rise card flex flex-col gap-3"
          style={{ "--d": `${Math.min(i, 4) * 60 + 100}ms` } as React.CSSProperties}
        >
          <h2 className="font-display text-xl font-bold">{s.title}</h2>
          <ul className="flex list-disc flex-col gap-2 pl-5 text-sm leading-relaxed marker:text-muted">
            {s.points.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
