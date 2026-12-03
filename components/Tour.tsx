"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";

/**
 * A short guided tour of the dashboard. It starts right after sign-up (?welcome=1) and from the
 * Help page's "Take the tour" button (?tour=1). Each step points at an element with a matching
 * `data-tour` attribute; steps whose element isn't on the page are skipped.
 */
type Step = { target?: string; title: string; text: string };

const STEPS: Step[] = [
  {
    title: "A quick look around",
    text: "Here are the main parts of paisa. It takes under a minute, and you can leave any time.",
  },
  {
    target: "month",
    title: "Pick a month",
    text: "Use the arrows, or choose the month, to see what you spent in any month.",
  },
  {
    target: "total",
    title: "Your month at a glance",
    text: "How much you've spent, and how it compares with last month. Charts and budgets are further down.",
  },
  {
    target: "nav-expenses",
    title: "Add your expenses",
    text: "Add what you spend here. paisa suggests a category as you type. You can also search your list and download it.",
  },
  {
    target: "nav-budgets",
    title: "Set budgets",
    text: "Give any category a monthly limit, and see how much is left right here on the dashboard.",
  },
  {
    target: "notion",
    title: "Keep a copy in Notion",
    text: "If you use Notion, connect it here. Changes made in either place show up in the other.",
  },
  {
    target: "nav-help",
    title: "Help is always here",
    text: "Read how everything works, or take this tour again, from the Help page.",
  },
];

const EDGE = 16; // keep the card this far from the screen edges
const GAP = 14; // space between the highlighted part and the card
const PAD = 6; // space between the highlighted part and its outline

type Box = { top: number; left: number; width: number; height: number };
type Place = { spot: Box | null; card: { top: number; left: number } };

function findTarget(step: Step | undefined) {
  return step?.target ? document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`) : null;
}

/** Next step (in `dir` direction) that can be shown: no target, or its target is on the page. */
function nextShown(from: number, dir: 1 | -1) {
  for (let i = from + dir; i >= 0 && i < STEPS.length; i += dir) {
    if (!STEPS[i].target || findTarget(STEPS[i])) return i;
  }
  return -1;
}

export function Tour({ start }: { start: boolean }) {
  const [step, setStep] = useState(start ? 0 : -1);
  const [place, setPlace] = useState<Place | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const textId = useId();
  const current = step >= 0 ? STEPS[step] : undefined;
  const isFirst = step === 0;
  const isLast = step >= 0 && nextShownSafe(step) === -1;

  // Take ?tour=1 out of the address, so reloading the page doesn't start the tour again.
  useEffect(() => {
    if (!start) return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has("tour")) return;
    url.searchParams.delete("tour");
    // `null` state, as in Next's docs, so the router picks up the new address.
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, [start]);

  // Work out where the outline and the card go, from where the target is on screen right now.
  const measure = useCallback(() => {
    const box = card.current?.getBoundingClientRect();
    if (!current || !box) return;
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const el = findTarget(current);
    if (!el) {
      setPlace({ spot: null, card: { top: Math.max(EDGE, (vh - box.height) / 2), left: (vw - box.width) / 2 } });
      return;
    }
    const r = el.getBoundingClientRect();
    const spot = { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 };
    let top = spot.top + spot.height + GAP;
    if (top + box.height > vh - EDGE) {
      const above = spot.top - GAP - box.height;
      top = above >= EDGE ? above : vh - box.height - EDGE;
    }
    const left = Math.min(Math.max(EDGE, r.left + r.width / 2 - box.width / 2), vw - box.width - EDGE);
    setPlace({ spot, card: { top, left } });
  }, [current]);

  // On each step: bring the target into view, follow it while the page scrolls or resizes, and focus the card.
  useEffect(() => {
    if (!current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    findTarget(current)?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    let frame = requestAnimationFrame(measure);
    const follow = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    // Parts of the dashboard fade in after loading; measure again once they've settled.
    const settled = window.setTimeout(follow, 800);
    window.addEventListener("scroll", follow, { passive: true });
    window.addEventListener("resize", follow);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settled);
      window.removeEventListener("scroll", follow);
      window.removeEventListener("resize", follow);
    };
  }, [current, measure]);

  // While the tour is open, the page behind can't be reached (also by screen readers).
  // When it closes, focus goes back where it was, or to the month row.
  const open = current !== undefined;
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const page = document.querySelector("main");
    if (page) page.inert = true;
    return () => {
      if (page) page.inert = false;
      const back = before && before !== document.body ? before : findTarget(STEPS[1])?.querySelector<HTMLElement>("a, button");
      back?.focus({ preventScroll: true });
    };
  }, [open]);

  // Focus the main button once the card is placed (a hidden card can't take focus).
  const placed = place !== null;
  useEffect(() => {
    if (current && placed) primary.current?.focus({ preventScroll: true });
  }, [current, placed]);

  // Escape closes the tour; Tab stays inside the card.
  useEffect(() => {
    if (!current) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setStep(-1);
        return;
      }
      if (e.key !== "Tab" || !card.current) return;
      const buttons = [...card.current.querySelectorAll<HTMLButtonElement>("button")];
      if (!buttons.length) return;
      e.preventDefault();
      const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const to = at === -1 ? 0 : (at + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
      buttons[to].focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [current]);

  if (!current) return null;

  const go = (dir: 1 | -1) => {
    setStep(nextShown(step, dir));
  };

  return (
    <div className="tour-layer">
      {place?.spot ? (
        <div className="tour-spot" style={place.spot} aria-hidden="true" />
      ) : (
        <div className="tour-scrim" aria-hidden="true" />
      )}
      <div
        ref={card}
        key={step}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={textId}
        className="tour-card flex flex-col gap-3 p-5"
        style={place ? place.card : { top: 0, left: 0, visibility: "hidden" }}
      >
        <p className="eyebrow">
          {STEPS.slice(0, step + 1).filter(canShow).length} of {STEPS.filter(canShow).length}
        </p>
        <h2 id={titleId} className="font-display text-xl font-bold">
          {current.title}
        </h2>
        <p id={textId} className="text-sm leading-relaxed text-muted">
          {current.text}
        </p>
        <div className="flex items-center justify-between gap-2">
          {isLast ? (
            <span />
          ) : (
            <button type="button" className="button-ghost button-sm" onClick={() => setStep(-1)}>
              Skip tour
            </button>
          )}
          <div className="flex gap-2">
            {!isFirst && (
              <button type="button" className="button-ghost button-sm" onClick={() => go(-1)}>
                Back
              </button>
            )}
            <button ref={primary} type="button" className="button-primary button-sm" onClick={() => (isLast ? setStep(-1) : go(1))}>
              {isLast ? "Done" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Whether a step can be shown on this page (used for the "2 of 7" count). */
function canShow(step: Step) {
  return typeof document === "undefined" || !step.target || Boolean(findTarget(step));
}

/** nextShown, but safe while the page is first drawn on the server. */
function nextShownSafe(from: number) {
  return typeof document === "undefined" ? (from < STEPS.length - 1 ? from + 1 : -1) : nextShown(from, 1);
}
