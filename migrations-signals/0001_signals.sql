-- Daily visit counts for arithim.com (database arithim-signals, binding SIGNALS_DB).
-- Kept apart from migrations/, which belongs to the calls database.
-- There is no column for a visitor, an IP address, a device or anything typed, and none may be added.
CREATE TABLE IF NOT EXISTS signals (
  day            TEXT    NOT NULL, -- YYYY-MM-DD, UTC
  event          TEXT    NOT NULL, -- page_view, sample_open, form_start, form_sent
  page           TEXT    NOT NULL, -- a known path such as /contact
  product        TEXT    NOT NULL DEFAULT '', -- a known slug or empty
  referrer_group TEXT    NOT NULL, -- none, search, ai, social, other, internal
  n              INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, event, page, product, referrer_group)
) WITHOUT ROWID;
