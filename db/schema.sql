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

-- Notion rows already brought in as expenses, so "Bring in from Notion" never adds one twice.
-- The row stays here even if the expense is deleted later, so it isn't brought back.
CREATE TABLE IF NOT EXISTS notion_imports (
  notion_row  text PRIMARY KEY,
  expense_id  integer,
  imported_at timestamptz NOT NULL DEFAULT now()
);
