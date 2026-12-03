"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { saveAmountStyle } from "@/app/actions";
import { formatINR, type AmountStyle } from "@/lib/money";
import { ChoiceGroup } from "./ChoiceGroup";
import { useFeedback } from "./Feedback";

type Theme = "light" | "dark" | "auto";

function savedTheme(): Theme {
  try {
    const t = localStorage.getItem("theme");
    return t === "light" || t === "dark" ? t : "auto";
  } catch {
    return "auto";
  }
}

// Other places that change the theme (the header button) send this event.
function onThemeChange(callback: () => void) {
  addEventListener("themechange", callback);
  addEventListener("storage", callback);
  return () => {
    removeEventListener("themechange", callback);
    removeEventListener("storage", callback);
  };
}

function applyTheme(theme: Theme) {
  try {
    localStorage.setItem("theme", theme);
  } catch {
    // Private mode: the choice just won't be remembered.
  }
  const dark = theme === "dark" || (theme === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  dispatchEvent(new Event("themechange"));
}

const SAMPLE = 1_25_000_00; // ₹1,25,000

export function SettingsForm({ amountStyle }: { amountStyle: AmountStyle }) {
  const { toast } = useFeedback();
  // The theme is stored in this browser, so the server can't know it (undefined until the page opens).
  const theme = useSyncExternalStore(onThemeChange, savedTheme, () => undefined);
  const [amounts, setAmounts] = useState(amountStyle);
  const [saving, start] = useTransition();

  function chooseTheme(next: Theme) {
    // No toast: the page changing colour already shows it worked.
    applyTheme(next);
  }

  function chooseAmounts(next: AmountStyle) {
    const before = amounts;
    setAmounts(next);
    start(async () => {
      const result = await saveAmountStyle(next);
      if (result.error) {
        setAmounts(before);
        toast(result.error, { bad: true });
      } else {
        toast("Amount style saved.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-8">
      <ChoiceGroup<Theme>
        name="theme"
        legend="Theme"
        hint="Auto matches your phone or computer, and switches when it does."
        value={theme}
        onChange={chooseTheme}
        choices={[
          { value: "light", label: "Light", note: "Ivory background" },
          { value: "dark", label: "Dark", note: "Near-black background" },
          { value: "auto", label: "Auto", note: "Follows your device" },
        ]}
      />
      <ChoiceGroup<AmountStyle>
        name="amounts"
        legend="Amounts"
        hint="How money is shown across the app. Notion summaries and downloads always use the full amount."
        value={amounts}
        onChange={chooseAmounts}
        disabled={saving}
        choices={[
          { value: "full", label: "Full", note: formatINR(SAMPLE, "full") },
          { value: "short", label: "Short", note: `${formatINR(SAMPLE, "short")}, ${formatINR(12_500_00, "short")}` },
        ]}
      />
    </div>
  );
}
