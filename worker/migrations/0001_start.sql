-- Every price seen, so Fly-Bean builds its own price history.
CREATE TABLE prices (
  at TEXT NOT NULL,       -- ISO time it was seen
  origin TEXT NOT NULL,
  dest TEXT NOT NULL,
  length TEXT NOT NULL,   -- weekend, week, two-weeks, or empty
  out TEXT NOT NULL,
  back TEXT NOT NULL,     -- empty for one-way
  cents INTEGER NOT NULL,
  PRIMARY KEY (at, origin, dest, length, out, back)
) WITHOUT ROWID;

-- The last price check per trip. answer is NULL when the check found no flights.
CREATE TABLE checks (
  id TEXT PRIMARY KEY,
  at TEXT NOT NULL,
  deal_cents INTEGER NOT NULL,  -- the deal's price when it was checked
  answer TEXT
) WITHOUT ROWID;

-- One row per search sent. Failed searches are kept but not counted, as SerpApi doesn't count them either.
CREATE TABLE searches (
  id INTEGER PRIMARY KEY,
  at TEXT NOT NULL,
  month TEXT NOT NULL,
  kind TEXT NOT NULL,     -- weekly or hand
  engine TEXT NOT NULL,
  counted INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX searches_month ON searches (month, counted);

-- Small saved values as JSON: homes, scan progress, last deals, the ready-made finds list.
CREATE TABLE state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
) WITHOUT ROWID;
