-- People who use the app. Passwords are stored only as scrypt hashes (lib/password.ts).
CREATE TABLE IF NOT EXISTS users (
  id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email         text        NOT NULL UNIQUE CHECK (email = lower(email) AND char_length(email) BETWEEN 3 AND 254),
  password_hash text        NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS expenses (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  amount_paise integer     NOT NULL CHECK (amount_paise > 0),
  description  text        NOT NULL CHECK (char_length(description) BETWEEN 1 AND 200),
  category     text        NOT NULL CHECK (category IN
    ('Food','Transport','Shopping','Bills','Health','Entertainment','Education','Other')),
  spent_on     date        NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS expenses_spent_on_idx ON expenses (spent_on);

-- Monthly spending limit per category. A category without a row has no limit.
CREATE TABLE IF NOT EXISTS budgets (
  category     text NOT NULL CHECK (category IN
    ('Food','Transport','Shopping','Bills','Health','Entertainment','Education','Other')),
  amount_paise integer NOT NULL CHECK (amount_paise > 0)
);

-- Each expense and budget belongs to one person. Rows from before accounts existed have no
-- owner until the account with OWNER_EMAIL is created, and then they become that person's.
-- (No semicolons in comments: scripts/setup-db.mjs splits this file at each one.)
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS user_id integer REFERENCES users (id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS expenses_user_spent_on_idx ON expenses (user_id, spent_on);
ALTER TABLE budgets ADD COLUMN IF NOT EXISTS user_id integer REFERENCES users (id) ON DELETE CASCADE;
-- Budgets used to be one row per category. Now it's one row per person and category.
ALTER TABLE budgets DROP CONSTRAINT IF EXISTS budgets_pkey;
CREATE UNIQUE INDEX IF NOT EXISTS budgets_user_category_idx ON budgets (user_id, category);

-- Notion sign-in data and settings, encrypted with a key derived from SESSION_SECRET.
-- Keys: "<site>|client" (the app's registration with Notion, shared by everyone on that site)
-- and "<site>|u<user id>|<name>" (one person's Notion tokens and settings).
CREATE TABLE IF NOT EXISTS notion_auth (
  key        text PRIMARY KEY,
  value      text        NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Keeping each person's expenses in step with their "paisa. expenses" table in Notion (lib/notion-sync.ts).
-- notion_page is the Notion row (32-letter page id) for this expense, empty until it's added there.
-- notion_seen_at is the row's "Last edited" time when paisa last matched it, so later edits in Notion stand out.
-- notion_pending is true while a change made in paisa still has to be written to Notion.
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS notion_page text;
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS notion_seen_at timestamptz;
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS notion_pending boolean NOT NULL DEFAULT true;
CREATE UNIQUE INDEX IF NOT EXISTS expenses_user_notion_page_idx ON expenses (user_id, notion_page);

-- Notion rows to move to Notion's Trash because the expense was deleted in paisa.
-- Until that's done they're also ignored when reading Notion, so they don't come back.
CREATE TABLE IF NOT EXISTS notion_trash (
  user_id integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  page_id text    NOT NULL,
  PRIMARY KEY (user_id, page_id)
);

-- One row per person: which Notion table the links above belong to, when it was last checked,
-- and a short lock so two updates for the same person never run at once.
CREATE TABLE IF NOT EXISTS notion_sync (
  user_id      integer PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  table_ds     text,
  synced_at    timestamptz,
  locked_until timestamptz
);
