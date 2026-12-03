import { redirect } from "next/navigation";
import { AccountForm } from "@/components/AccountForm";
import { AuthPage } from "@/components/AuthPage";
import { currentUser } from "@/lib/auth";

export default async function SignupPage() {
  if (await currentUser()) redirect("/");
  return (
    <AuthPage title="Create your account" intro="Your expenses and budgets are private to your account.">
      <AccountForm mode="signup" />
    </AuthPage>
  );
}
