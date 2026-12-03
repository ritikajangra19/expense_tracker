"use client";

import { useTransition } from "react";
import { logout } from "@/app/actions";
import { useFeedback } from "./Feedback";

export function LogoutButton() {
  const { confirm } = useFeedback();
  const [pending, start] = useTransition();

  async function ask() {
    const ok = await confirm({
      title: "Log out?",
      message: "You'll need your password to come back in.",
      confirmLabel: "Log out",
      danger: true,
    });
    if (ok) start(() => logout());
  }

  return (
    <button type="button" className="button-ghost" onClick={ask} disabled={pending}>
      {pending ? "Logging out..." : "Log out"}
    </button>
  );
}
