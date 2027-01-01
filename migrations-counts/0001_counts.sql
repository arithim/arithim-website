-- Daily event totals for the landowner check test (functions/api/count.js). No personal data.
CREATE TABLE IF NOT EXISTS counts (
  day   TEXT NOT NULL,
  event TEXT NOT NULL CHECK (event IN ('check', 'pay_click')),
  n     INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, event)
);
