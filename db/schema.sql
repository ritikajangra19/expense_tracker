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
  category     text PRIMARY KEY CHECK (category IN
    ('Food','Transport','Shopping','Bills','Health','Entertainment','Education','Other')),
  amount_paise integer NOT NULL CHECK (amount_paise > 0)
);

-- Notion sign-in data for the "Save to Notion" button (client registration, tokens).
-- Values are encrypted with a key derived from SESSION_SECRET.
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
