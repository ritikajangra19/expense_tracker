---
name: notion-mcp
description: How the app talks to Notion's hosted MCP server. Use when adding or changing anything that reads or writes Notion.
---

# Notion through MCP

## Where things are
- `lib/notion.ts` — sign-in (OAuth with PKCE, dynamic client registration) via `NotionAuth`, encrypted storage in the `notion_auth` table, and helpers that call Notion tools.
- `app/notion/callback/route.ts` — Notion sends the browser back here after "Allow".
- `app/actions.ts` — server actions behind the Notion buttons.
- `components/NotionCard.tsx` — the dashboard card.
- `lib/report.ts` — the monthly report text (pure, unit tested).

## Rules
- Sign-in data is keyed by site origin (`requestOrigin()`); localhost and the live site connect separately. Background jobs use the production origin from `VERCEL_PROJECT_PRODUCTION_URL`.
- Never log or return tokens. Only server code touches Notion.
- Don't guess tool names or arguments. Check the live list first (scratch script calling `tools/list` with a connected client) and keep a note of the schema you rely on.
- Tool calls go through one helper that connects, calls, closes, and turns failures into friendly messages. An `UnauthorizedError` means the connection ended: disconnect and ask the user to connect again.
- Notion rotates refresh tokens; avoid running two Notion calls for the same origin at the same time.
- Keep writes idempotent: remember Notion page ids in our database so repeating an action updates instead of duplicating.

## Testing
- Use the local site with the dev database branch. The user must click Connect Notion and Allow themselves.
- Pages created while testing stay in the user's Notion; tell them what was created.
