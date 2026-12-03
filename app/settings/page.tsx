import { Header } from "@/components/Header";
import { SettingsForm } from "@/components/SettingsForm";
import { requireAuth } from "@/lib/auth";
import { getAmountStyle } from "@/lib/prefs";

export default async function SettingsPage() {
  const user = await requireAuth();
  const amountStyle = await getAmountStyle();

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-8">
      <Header />
      <div className="rise flex flex-col gap-2">
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Settings</h1>
        <p className="text-muted">Choose how the app looks. Changes are saved straight away. The theme is remembered on this device.</p>
      </div>
      <div className="rise" style={{ "--d": "120ms" } as React.CSSProperties}>
        <SettingsForm amountStyle={amountStyle} />
      </div>
      <section className="rise card flex flex-col gap-4" style={{ "--d": "200ms" } as React.CSSProperties}>
        <h2 className="font-display text-xl font-bold">Account</h2>
        <p className="text-sm text-muted">
          You&apos;re logged in as <span className="font-medium text-foreground [overflow-wrap:anywhere]">{user.email}</span>.
        </p>
      </section>
    </main>
  );
}
