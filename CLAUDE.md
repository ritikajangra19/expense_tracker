@AGENTS.md

# paisa. — personal expense tracker

Expense tracker in Indian rupees with email-and-password accounts; each person sees only their own data. Live on Vercel; data in Neon Postgres.

## Stack
- Next.js 16 App Router (Turbopack), React 19, TypeScript, Tailwind CSS 4. `proxy.ts` replaces middleware.
- Neon Postgres via `@neondatabase/serverless` (`lib/db.ts`). `LOCAL_DB=1` uses PGlite in `.pglite/` (dev only).
- Category suggestions: Hugging Face model in a browser Web Worker (`lib/categorizer.worker.ts`). No paid AI APIs.
- Notion: the app is an MCP client of Notion's hosted MCP server (`lib/notion.ts`, `@modelcontextprotocol/sdk`). Each person's expenses stay in step both ways with their "paisa. expenses" Notion table (`lib/notion-sync*.ts`; read the `notion-mcp` skill first).
- Money is integer paise everywhere (`lib/money.ts`). Dates use Asia/Kolkata (`lib/dates.ts`).

## Commands
- `npm run dev` — the user usually runs this themselves on port 3000. Never kill their process.
- `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`
- `npm run db:setup` — applies `db/schema.sql` to `DATABASE_URL`.

## Databases
- `.env.local` points at a Neon **dev branch**; Vercel points at the main branch (live data). Local tests never touch live data.
- Never print `.env.local` or any connection string. Test connections with a script that prints only OK/FAILED.
- Schema changes: add `CREATE TABLE IF NOT EXISTS` / `ALTER ... IF NOT EXISTS` to `db/schema.sql`, run `npm run db:setup` locally. The live database gets it automatically: `npm run build` runs `scripts/migrate-on-deploy.mjs` first, which applies the schema only on Vercel production deploys (`VERCEL_ENV=production`).
- Because the schema is applied while the old version is still live, changes must be additive (new tables, new columns with defaults or nullable). Never rename or drop a column in the same deploy that stops using it; ask the user first. No semicolons in `schema.sql` comments.

## Rules
- Build only what the user asked for. Suggest extras; don't add them unasked.
- Don't invent APIs. Check `node_modules/next/dist/docs/`, library types, or live tool schemas (`tools/list`) before using an API.
- Keep the look: read the `ui-theme` skill before ANY UI change, however small. In short:
  - Buttons, not underlined links.
  - `useFeedback()` confirm box before deleting, logging out or disconnecting, and a toast after it works.
  - Theme tokens only. Use the app's own `DatePicker`, `Select` and `Modal`; never the browser's date or select pickers.
  - Slide-in colour on hover, no lifts or glows.
  - Toasts top-right with ×.
  - Readable dates (`dateLabel`).
  - Full month names ("December 2026").
  - Amounts via `formatINR(paise, amountStyle)`.
  - Check both themes and mobile width.
- Edit source files with the Edit/Write tools. The dev server sometimes misses files changed by shell scripts (sed, python), which leaves the page stale.
- Text the user sees must be plain and friendly: no technical words (MCP, model, database, env var, error codes). Log technical details with `console.error` instead.
- Every page, route and server action calls `requireAuth()` (it returns the signed-in user) and passes `user.id` to every data function. Every query filters by `user_id`; add a test in `tests/accounts.test.ts` proving one person can't reach another's new data. Secrets stay server-side.
- Ask before `git push` (each push redeploys the live site) and before deleting or overwriting data.
- Before calling work done, follow the `ship-check` skill.
