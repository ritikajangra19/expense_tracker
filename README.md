# Expense Tracker

A personal expense tracker in rupees. A small Hugging Face model runs in your browser and suggests a category, so no AI key is needed.

Built with Next.js, Postgres (Neon), Transformers.js and Recharts.

## Features

- Add, edit, delete and search expenses, with a CSV download of any filtered list.
- Automatic category suggestions from a small Hugging Face model that runs in your browser.
- Dashboard with a count-up total, comparison with last month, category donut, 6-month chart and latest expenses.
- Monthly budgets per category with progress bars.
- Light (ivory with terracotta) and dark (near-black with coral) themes; the new theme spreads out from the toggle button.
- Plain backgrounds, with gentle fade-in and count-up animations that switch off if your device asks for reduced motion.

## Run on your computer

```powershell
npm install
```

Copy `.env.example` to `.env.local` and set `APP_PASSWORD` (8+ characters) and `SESSION_SECRET` (32+ random characters). Skip the copy if `.env.local` already exists.

```powershell
npm run dev
```

Open http://localhost:3000 and log in with your `APP_PASSWORD`.

With `DATABASE_URL` empty, development uses a local database in the `.pglite` folder. The first category suggestion downloads the model (a few tens of MB), so it needs internet and takes a moment.

## Use a Neon database

1. Create a free account and project at https://neon.com.
2. Put the connection string in `.env.local` as `DATABASE_URL`.
3. Create the table:

```powershell
npm run db:setup
```

4. Restart `npm run dev`. Data in the local `.pglite` database is not copied to Neon.

Run `npm run db:setup` again after updating the code, because new versions can add tables (budgets were added this way).

To try changes without touching Neon, start the app with `LOCAL_DB=1` (for example `set LOCAL_DB=1&& npm run dev` in a Windows terminal). It uses the local `.pglite` database instead.

## Notion (MCP inside the app)

The dashboard has a **Notion** card. The app is an MCP client of Notion's hosted MCP server (`https://mcp.notion.com/mcp`) and uses its tools (`notion-create-database`, `notion-create-pages`, `notion-update-page`, `notion-fetch`, `notion-query-data-sources`). No custom MCP server is involved.

1. Click **Connect Notion** and allow access on Notion's page. The app registers itself with Notion automatically (OAuth with PKCE), so there is no key to copy.
2. **Monthly report:** click **Save <month> to Notion**. The first save creates a table called "paisa. monthly reports" (Month, Total, Top category, Over budget). Each month gets one row with the full report inside; saving a month again updates its row instead of adding a new one.
3. **Automatic report:** with the box ticked, the Vercel site saves last month on the 1st of each month at about 06:00 IST (Vercel Cron, see `vercel.json`).
4. **Bring in from Notion:** paste the link of a Notion table that has a name, an amount (number) and a date column. New rows become expenses; rows brought in before are skipped (table `notion_imports`). Up to 100 rows per click.

Sign-in data and these settings are stored encrypted in the `notion_auth` table, using a key derived from `SESSION_SECRET`. Changing `SESSION_SECRET` means connecting again. Your computer (localhost) and the Vercel site connect separately. Run `npm run db:setup` to create the tables.

## MCP with Docker MCP Toolkit

These MCP servers help you build the app and ask about your data from Claude Code. They are separate from the Notion feature above.

1. Open Docker Desktop and go to **MCP Toolkit** (if missing: **Settings → Beta features → Enable Docker MCP Toolkit**).
2. Under **Profiles**, create `expense-tracker`.
3. Under **Catalog**, add Context7, Playwright, GitHub and Neon to the profile. Enter any sign-in or token there.
4. Under **Clients**, connect **Claude Code**.
5. Start a new Claude Code session in this folder.

Then try: "Using Neon, how much did I spend on Food this month?" Amounts are stored in paise (100 paise = ₹1) in the `expenses` table.

Neon MCP can change and delete data. Read each query before you approve it.

## Deploy on Vercel

1. Set up Neon as above.
2. Push the project to a GitHub repository.
3. In Vercel, import the repository.
4. Add `DATABASE_URL`, `APP_PASSWORD` and `SESSION_SECRET` under **Environment Variables**. Use new, strong values.
5. For the automatic Notion report, also add `CRON_SECRET` (16+ random characters). Vercel sends it with each cron call. Keep **Automatically expose System Environment Variables** on, or set `APP_URL` to the site's domain (without `https://`).
6. Deploy, then run `npm run db:setup` against the live database once after schema changes.

Vercel's free Hobby plan is for personal, non-commercial use.

Login protection is simple: one password with a one-second delay after a wrong try. Choose a long password.

## Checks

```powershell
npm test
```

```powershell
npm run typecheck
```

```powershell
npm run lint
```

```powershell
npm run build
```
