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
