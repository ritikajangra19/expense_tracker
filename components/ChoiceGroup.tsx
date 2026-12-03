"use client";

// A set of options where one is picked, shown as selectable cards. Use for any setting with 2-4 choices.
export type Choice<T extends string> = { value: T; label: string; note?: string };

// One column per choice on wider screens, so there's never an empty gap.
const COLUMNS: Record<number, string> = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-4" };

export function ChoiceGroup<T extends string>({
  name,
  legend,
  hint,
  choices,
  value,
  onChange,
  disabled,
}: {
  name: string;
  legend: string;
  hint?: string;
  choices: Choice<T>[];
  value: T | undefined;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset className="card flex flex-col gap-4" disabled={disabled}>
      {/* The legend must be the fieldset's first child so screen readers name the group. */}
      <legend className="float-left w-full font-display text-xl font-bold">{legend}</legend>
      {hint && <p className="-mt-3 text-sm text-muted">{hint}</p>}
      <div className={`grid gap-4 ${COLUMNS[choices.length] ?? "sm:grid-cols-3"}`}>
        {choices.map((choice) => (
          <label
            key={choice.value}
            className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border p-4 transition-colors hover:border-foreground has-[:checked]:border-accent has-[:checked]:bg-soft"
          >
            <input
              type="radio"
              name={name}
              value={choice.value}
              checked={value === choice.value}
              onChange={() => onChange(choice.value)}
              className="mt-0.5"
            />
            <span className="flex flex-col gap-0.5">
              <span className="font-medium">{choice.label}</span>
              {choice.note && <span className="text-sm text-muted">{choice.note}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
