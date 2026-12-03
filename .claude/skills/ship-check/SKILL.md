---
name: ship-check
description: The checklist to run before saying a change is done, committing, or pushing in this project.
---

# Ship check

1. `npm test`, `npm run typecheck`, `npm run lint` — all clean. Run `npm run build` when routes, config, or server code changed.
2. If `db/schema.sql` changed: `npm run db:setup` against the dev branch, and tell the user the live database needs it too.
3. If the change is visible: open http://localhost:3000 in the browser pane (the user's dev server; don't start a second one), try the changed flow, check the console for errors, look at both themes and at mobile width (375px). Go through the `ui-theme` skill's list: buttons not underlined links, rows aligned, confirm box and toast used, full month names. Use the `ui-reviewer` subagent for larger UI changes.
4. Clean up any test data you created (only yours).
5. Summarise what changed and what was verified. Ask before `git push`; each push redeploys the live site.
6. After a push, wait ~2 minutes, then check the live site.
