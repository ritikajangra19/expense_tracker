import { Header } from "@/components/Header";
import { SettingsForm } from "@/components/SettingsForm";
import { requireAuth } from "@/lib/auth";
import { getAmountStyle } from "@/lib/prefs";

export default async function SettingsPage() {
  await requireAuth();
  const amountStyle = await getAmountStyle();

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-8">
      <Header />
      <div className="rise flex flex-col gap-2">
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Settings</h1>
        <p className="text-muted">Choose how the app looks. Changes are saved straight away.</p>
      </div>
      <div className="rise" style={{ "--d": "120ms" } as React.CSSProperties}>
        <SettingsForm amountStyle={amountStyle} />
      </div>
    </main>
  );
}
