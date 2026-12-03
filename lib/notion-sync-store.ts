import "server-only";
import { query } from "./db";
import type { LocalExpense, SyncPlan } from "./notion-sync-plan";

// paisa's side of keeping expenses in step with Notion. Every function takes the person's id
// and only touches their rows.

/** A time column as ISO text ("2026-12-03T08:32:06.973123+00:00"), which JavaScript can read exactly. */
const iso = (column: string) => `to_json(${column}) #>> '{}'`;

/** How long one update may hold the lock before another may start (if the first one crashed). */
const LOCK_SECONDS = 120;
/** Opening paisa checks Notion at most this often. "Update now" always checks. */
export const CHECK_EVERY_SECONDS = 120;

/**
 * Starts an update for this person, unless one is running or (when not forced) one ran recently.
 * Returns the Notion table the saved links belong to, or null when the update shouldn't run now.
 */
export async function beginSync(userId: number, force: boolean) {
  const rows = await query<{ tableDs: string | null }>(
    `INSERT INTO notion_sync AS s (user_id, locked_until) VALUES ($1, now() + make_interval(secs => $2))
     ON CONFLICT (user_id) DO UPDATE SET locked_until = EXCLUDED.locked_until
     WHERE (s.locked_until IS NULL OR s.locked_until < now())
       AND ($3 OR s.synced_at IS NULL OR s.synced_at < now() - make_interval(secs => $4))
     RETURNING table_ds AS "tableDs"`,
    [userId, LOCK_SECONDS, force, CHECK_EVERY_SECONDS],
  );
  return rows[0] ?? null;
}

/** Ends the update. `tableDs` is set when it finished; left out when it failed. */
export async function endSync(userId: number, tableDs?: string) {
  if (tableDs) {
    await query(`UPDATE notion_sync SET locked_until = NULL, synced_at = now(), table_ds = $2 WHERE user_id = $1`, [userId, tableDs]);
  } else {
    await query(`UPDATE notion_sync SET locked_until = NULL WHERE user_id = $1`, [userId]);
  }
}

export async function lastSynced(userId: number) {
  const rows = await query<{ at: string | null }>(`SELECT ${iso("synced_at")} AS at FROM notion_sync WHERE user_id = $1`, [userId]);
  return rows[0]?.at ?? null;
}

/** Forgets every link to Notion rows (the table was replaced): all expenses get added to the new table. */
export async function forgetNotionLinks(userId: number) {
  await query(`UPDATE expenses SET notion_page = NULL, notion_seen_at = NULL, notion_pending = true WHERE user_id = $1`, [userId]);
  await query(`DELETE FROM notion_trash WHERE user_id = $1`, [userId]);
}

export async function loadLocalExpenses(userId: number) {
  return query<LocalExpense>(
    `SELECT id, amount_paise AS "amountPaise", description, category, spent_on::text AS "spentOn",
            notion_page AS "notionPage", ${iso("notion_seen_at")} AS "notionSeenAt",
            notion_pending AS pending, ${iso("updated_at")} AS "updatedAt"
     FROM expenses WHERE user_id = $1 ORDER BY id`,
    [userId],
  );
}

export async function loadTrash(userId: number) {
  const rows = await query<{ page: string }>(`SELECT page_id AS page FROM notion_trash WHERE user_id = $1`, [userId]);
  return rows.map((r) => r.page);
}

export async function clearTrash(userId: number, pages: string[]) {
  await query(`DELETE FROM notion_trash WHERE user_id = $1 AND page_id = ANY($2)`, [userId, pages]);
}

/** Applies the paisa side of a plan: changes that came from Notion. */
export async function applyToPaisa(userId: number, plan: SyncPlan) {
  for (const { value: e, page, seenAt } of plan.insert) {
    await query(
      `INSERT INTO expenses (user_id, amount_paise, description, category, spent_on, notion_page, notion_seen_at, notion_pending)
       VALUES ($1, $2, $3, $4, $5, $6, $7, false) ON CONFLICT (user_id, notion_page) DO NOTHING`,
      [userId, e.amountPaise, e.description, e.category, e.spentOn, page, seenAt],
    );
  }
  for (const { id, value: e, seenAt } of plan.updateLocal) {
    await query(
      `UPDATE expenses SET amount_paise = $3, description = $4, category = $5, spent_on = $6,
         notion_seen_at = $7, notion_pending = false, updated_at = now()
       WHERE id = $1 AND user_id = $2`,
      [id, userId, e.amountPaise, e.description, e.category, e.spentOn, seenAt],
    );
  }
  for (const { id, seenAt } of plan.markSeen) {
    await query(`UPDATE expenses SET notion_seen_at = $3, notion_pending = false WHERE id = $1 AND user_id = $2`, [id, userId, seenAt]);
  }
  if (plan.deleteLocal.length) {
    await query(`DELETE FROM expenses WHERE user_id = $1 AND id = ANY($2)`, [userId, plan.deleteLocal]);
  }
  if (plan.unlink.length) {
    await query(
      `UPDATE expenses SET notion_page = NULL, notion_seen_at = NULL, notion_pending = true WHERE user_id = $1 AND id = ANY($2)`,
      [userId, plan.unlink],
    );
  }
}

/** Remembers the Notion row made for an expense. */
export async function linkExpense(userId: number, id: number, page: string, updatedAt: string) {
  // Only clears "pending" if the expense wasn't edited again while Notion was being written.
  await query(
    `UPDATE expenses SET notion_page = $3, notion_seen_at = NULL,
       notion_pending = (updated_at <> $4::timestamptz)
     WHERE id = $1 AND user_id = $2`,
    [id, userId, page, updatedAt],
  );
}

/** Marks an expense as written to Notion, unless it was edited again in the meantime. */
export async function markPushed(userId: number, id: number, updatedAt: string) {
  await query(`UPDATE expenses SET notion_pending = false WHERE id = $1 AND user_id = $2 AND updated_at = $3::timestamptz`, [
    id,
    userId,
    updatedAt,
  ]);
}
