import { redirect } from "next/navigation";
import { AccountForm } from "@/components/AccountForm";
import { AuthPage } from "@/components/AuthPage";
import { ToastOnLoad } from "@/components/Feedback";
import { currentUser } from "@/lib/auth";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await currentUser()) redirect("/");
  const { out } = await searchParams;
  return (
    <AuthPage title="Log in" intro="Welcome back. Log in to see your expenses.">
      {out === "1" && <ToastOnLoad text="You're logged out." param="out" />}
      <AccountForm mode="login" />
    </AuthPage>
  );
}
