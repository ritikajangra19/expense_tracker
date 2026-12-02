import { LoginForm } from "@/components/LoginForm";

export default function LoginPage() {
  return (
    <main className="mx-auto mt-24 max-w-sm px-4">
      <div className="card">
        <h1 className="mb-4 text-xl font-semibold">Expense Tracker</h1>
        <LoginForm />
      </div>
    </main>
  );
}
