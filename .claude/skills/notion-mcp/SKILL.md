---
name: notion-mcp
description: How the app talks to Notion's hosted MCP server. Use when adding or changing anything that reads or writes Notion.
---

# Notion through MCP

## Where things are
- `lib/notion.ts` — sign-in (OAuth with PKCE, dynamic client registration) via `NotionAuth`, encrypted storage in the `notion_auth` table, and helpers that call Notion tools.
- `app/notion/callback/route.ts` — Notion sends the browser back here after "Allow".
- `app/actions.ts` — server actions behind the Notion buttons.
- `components/NotionCard.tsx` — the dashboard card ("Update now", "Open in Notion", "Disconnect").
- `components/NotionAutoSync.tsx` — opening a page asks for an update (server throttles to every 2 minutes).
- Two-way "paisa. expenses" table: `lib/notion-sync.ts` (talks to Notion), `lib/notion-sync-plan.ts` (pure rules: who wins, what's new, what's deleted; unit tested), `lib/notion-sync-store.ts` (paisa's side; every query filters by user). Schema: `expenses.notion_page / notion_seen_at / notion_pending / updated_at`, tables `notion_trash` and `notion_sync`.

## Rules
- Sign-in data is keyed by site origin (`requestOrigin()`) plus the user id; localhost and the live site connect separately.
- **Notion's free plan limits `notion-query-data-sources` in rows and SQL mode to a few dozen calls per hour per workspace** (error `usage_limit_reached`). Read rows only in **view mode** (`view_url` of the saved view paisa creates, `page_size` 100, `start_cursor` = `next_cursor`), which has no such limit.
- `notion-delete-pages` needs `user_confirmed: true`. Only send it for rows the person deleted in paisa (they confirmed in paisa's confirm box). Never trash anything else.
- After paisa writes a row, Notion's "Last edited" changes; the plan compares values so that isn't counted as a change from Notion.
- Never log or return tokens. Only server code touches Notion.
- Don't guess tool names or arguments. Check the live list first (scratch script calling `tools/list` with a connected client) and keep a note of the schema you rely on.
- Tool calls go through one helper that connects, calls, closes, and turns failures into friendly messages. An `UnauthorizedError` means the connection ended: disconnect and ask the user to connect again.
- Notion rotates refresh tokens; avoid running two Notion calls for the same origin at the same time.
- Keep writes idempotent: remember Notion page ids in our database so repeating an action updates instead of duplicating.

## Testing
- Use the local site with the dev database branch. The user must click Connect Notion and Allow themselves.
- To run the real sync code without the browser, use a scratch vitest config (outside the repo) with `root` set to the project, `server-only` aliased to `tests/server-only-stub.ts`, and `node --env-file=.env.local`. It uses the dev database and that account's real Notion.
- Pages created while testing stay in the user's Notion; tell them what was created.
