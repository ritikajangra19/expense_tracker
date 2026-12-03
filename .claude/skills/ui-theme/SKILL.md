---
name: ui-theme
description: The paisa. design system and wording rules. MUST be read before adding or changing ANY page, component, button, link, form control, dialog, message, colour, CSS or user-visible text, including small tweaks. Covers buttons (never underlined links), confirm boxes, toasts, form controls, month and amount formats, and both themes.
---

# paisa. UI theme

The user wants every new feature to look like it was designed by one senior product designer.
Reuse the pieces below. Never invent a one-off style for a single screen.

## Look
- Light theme: ivory page (`#f6f1e9`), white cards, terracotta accent.
- Dark theme: neutral near-black page (`#0c0c0e`), graphite cards (`#161619`) with a faint white hairline edge, coral accent (`#f2875e`). No brown in dark mode. Colour comes only from the accent and the category colours. Never pure black, never green.
- Plain backgrounds. No gradients, glows or moving decoration behind content. It should not look "AI-generated".
- Fonts: `font-display` (Bricolage Grotesque) for headings and big numbers; the body font (DM Sans) for everything else.
- Motion only where it already exists: `rise`, `reveal`, `bar-grow`, count-up, skeleton pulse, the confirm box, toast and pop-up entrance, and the button hover. All of it switches off under `prefers-reduced-motion`.
- Button hover is a colour that **slides in from the left** (built into `button-primary`, `button-ghost` and `button-danger`). Never lift buttons, add glows or shadows, or "shine" effects on hover.

## Colours: tokens only, never hex in components
Tokens are defined in `app/globals.css` for `:root` (light) and `[data-theme="dark"]`:
`--background --foreground --card --card-edge --soft --border --muted --accent --accent-ink --accent-strong --hover-tint --link --danger --danger-strong --danger-ink --warn --cat-<category>`.
- Tailwind names: `bg-card`, `bg-soft`, `text-muted`, `text-link`, `text-danger`, `text-warn`, `bg-accent`, `text-accent-ink`, `border-border`, `divide-border`.
- Category colour: `categoryColor(category)` from `lib/categories.ts`.
- A new colour needs a token in both themes, with text contrast of at least 4.5:1 in both.

## Buttons and links
Anything you click to do something or to go somewhere is a **button-looking element**. Never use underlined text links (`underline`, `text-link underline`) for actions or navigation.

| Use | Classes |
|---|---|
| The one main action in an area (Save, Add, Filter) | `button-primary` |
| Secondary actions, navigation ("See all", "Open in Notion", "Cancel", "Clear filters") | `button-ghost` |
| Small actions inside card headers and list rows ("Edit", "See all", "Disconnect") | `button-ghost button-sm` |
| Destructive action in a row ("Delete") | `button-ghost button-sm text-danger` |
| Confirm button for something that can't be undone (only inside the confirm box) | `button-danger` |

- A `<Link>` or `<a>` that looks like a button uses the same classes.
- Don't put links inside sentences. Write the sentence, then put the button below or beside it.
- Buttons in a row or list item sit together in one `flex gap-2` group, aligned to the end: `flex w-full justify-end gap-2 sm:w-auto`. On phones they go under the row; on wider screens they sit at the end of the row. Check that every row lines up.
- Card headers: `flex items-center justify-between gap-3`, with the title on the left and a `button-sm` on the right.
- Labels say what happens: "Edit budgets", not "Edit"; "Open in Notion", not "Click here".

## Asking and telling: one confirm box, one toast
Use `useFeedback()` from `components/Feedback.tsx` (the provider is already in `app/layout.tsx`). Never use `window.confirm`, `alert`, or a hand-built modal.
- **Confirm first** for anything that removes, ends or can't be undone: delete, log out, disconnect, reset, overwrite.
  ```tsx
  const { confirm, toast } = useFeedback();
  if (!(await confirm({ title: "Delete this expense?", message: '"Tea" will be removed for good. This can\'t be undone.', confirmLabel: "Delete", danger: true }))) return;
  ```
  - The title is a question.
  - The message says what will happen, in plain words.
  - `confirmLabel` repeats the action.
  - Use `danger: true` for anything destructive.
- **Toast after it worked**: `toast("Deleted \"Tea\".")`, `toast("Changes saved.")`, `toast("Budgets saved.")`. Use `toast(text, { bad: true })` when something failed with no other place to show it.
  - Toasts appear top-right, have a close (×) button, and disappear after 4 seconds. No dots or icons.
  - Don't toast when the result is already obvious on screen (for example changing the theme).
- **Forms in a pop-up window** (for example "Edit expense"): use `components/Modal.tsx`. Editing happens in a Modal, never on a separate page or with `?edit=` in the address.
- Form validation errors stay next to the form, never in toasts. See "Checking what people type" below.
- To show a toast after a redirect (for example on the login page), use `<ToastOnLoad text="..." />`.

## Form controls
Never use the browser's own pickers; they don't match the theme.
- Text and number inputs: `<input className="field">`, inside a `<label>` with visible text.
- **Dates, months, years**: `components/DatePicker.tsx` (`mode="day"` or `mode="month"`). It shows "Thu, 3 December 2026" and has Year / Month / Day tabs. Never use `<input type="date">` or `type="month"`.
- **Dropdowns**: `components/Select.tsx` (pass category `color`s to show dots). Never use `<select>`.
- Both take a `label` prop, and a `name` so they work inside a `<form>`. Use `value`/`onChange` when controlled, `defaultValue` otherwise.
- Checkboxes and radios: plain `<input type="checkbox|radio">`, wrapped in a `<label>` with visible text. They are styled globally. Don't add `accent-*` classes or custom boxes.
- A setting with 2 to 4 choices: use `components/ChoiceGroup.tsx` (selectable cards), as on the Settings page.
- A new pop-up (calendar-like) uses the `popover` class and `usePopover()`, so it closes on an outside click or Escape and sits above nearby cards.

## Checking what people type
Never let the browser show its own "Please fill out this field" bubbles.
- Every `<form>` gets `noValidate`. Don't use `required`, `min`, `max`, `pattern` or `type="email|url|number"` to check input.
- Write each check once in `lib/validation.ts` as a function that returns a friendly message or `null` (like `amountProblem`, `descriptionProblem`, `notionLinkProblem`). The form calls it before sending, and the server action calls the same function and returns `{ fieldErrors: { fieldName: message } }`.
- Show the message under its field with `<FieldError id=... message=... />` (`components/FieldError.tsx`). Give the input `aria-invalid` and `aria-describedby` pointing at that id; the field border turns red by itself. `DatePicker` and `Select` take an `error` prop instead.
- Check on submit, show every problem at once, and move focus to the first one with `focusFirstInvalid(form)`. After that first try, re-check as the person types, so a message disappears as soon as it's fixed. Don't nag before the first submit.
- Messages say what to do, with an example: "Use numbers only, like 250 or 250.50." Not "Invalid input".
- If a field error would push a button out of line (a box and a button in one row), put the `FieldError` below the whole row.
- Problems that aren't about one field ("This expense no longer exists.") go in a `role="alert"` `text-danger` line above the buttons.

## Moving between pages
- Use `<Link>`, `router.push`, or `next/form`'s `<Form>` for filters. Never use a plain `<form action="/...">` GET: a full page reload can briefly show an old copy of the page.
- Pickers that change what a page shows (such as the dashboard month) switch straight away, with no extra "Show" button.

## Layout
- Page shell: `<main className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-8">` (the dashboard uses `max-w-5xl`), with `<Header />` first.
- Every content box uses `card`. Section titles: `font-display text-xl font-bold`. Page titles: `font-display text-4xl font-extrabold tracking-tight`.
- Even spacing: `gap-8` between sections, `gap-4` or `gap-5` inside cards and grids. No one-off margins.
- A new page needs a matching `loading.tsx` using `components/Skeleton.tsx`, and a link in `components/NavLinks.tsx` if it is a main page.

## Every screen size
Design for phones first, then widen. The app must work from 320px (small phones) to wide desktops, with nothing sticking out sideways.
- Breakpoints: phones by default, `min-[480px]:` for large phones, `sm:` (640px), `md:` (768px, tablets: the menu sits beside the logo from here), `lg:` (1024px).
- Grids start at one or two columns and add columns at wider sizes (`grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-4`). Never a fixed multi-column grid without a phone layout.
- Big numbers and names in narrow boxes: add `min-w-0` on the box and `[overflow-wrap:anywhere]` on the text, and check a long value such as "Entertainment" or "₹1,25,000.00" at 320px.
- Rows with a picker between buttons (like the dashboard month row) don't wrap: the picker gets `min-w-0 flex-1` on phones and the buttons `shrink-0`.
- Pop-ups never assume width: cap them with `w-[min(18.5rem,calc(100vw-3.5rem))]` or similar, and check them inside the Edit window at 320px.
- Tap targets on phones are at least about 36px tall.
- Check at 320, 375, 768, 1024 and 1440px. A quick test: `document.documentElement.scrollWidth` must equal the window width on every page.

## Numbers and dates
- Money: `formatINR(paise, amounts)`, where `amounts` comes from `getAmountStyle()` (`lib/prefs.ts`) on the server and is passed to client components as `amountStyle`. Notion summaries and CSV always use the full style.
- Months: `monthLabel("2026-12")` gives "December 2026". Use it everywhere there is room. `monthShortLabel` is only for chart axes. Never show "Dec 26": it reads like a date.
- Dates: `dateLabel("2026-12-03")` gives "3 December 2026"; `dateLabel(d, true)` gives "Thu, 3 December 2026". Never show raw `2026-12-03` to people (CSV and Notion data are the exception).

## Wording
- Plain, friendly, short, written for a beginner. Say what happened and what to do: "Couldn't reach Notion. Please try again in a moment."
- No technical words: not MCP, model, server, database, token, cookie, env, sync, API or error codes. Log those with `console.error`.
- Sentence case. Buttons start with a verb: "Save December 2026 summary", "Add expenses".

## Before saying it's done
Look at the change in the browser pane in both themes and at 320px, 375px, 768px and desktop width (see "Every screen size"). Check that rows and buttons line up and that nothing is underlined. Then follow the `ship-check` skill.
