# Expense Tracker

A personal expense tracker in rupees. A small Hugging Face model runs in your browser and suggests a category, so no AI key is needed.

Built with Next.js, Postgres (Neon), Transformers.js and Recharts.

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

## MCP with Docker MCP Toolkit

These MCP servers help you build the app and ask about your data from Claude Code. The app itself does not use them.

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
5. Deploy.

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
