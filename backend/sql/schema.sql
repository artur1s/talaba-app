-- Schema for the student discount app prototype (PostgreSQL 14+). Safe to run repeatedly.

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  student_number TEXT UNIQUE,
  university    TEXT,
  verified_at   TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Stand-in for the university student register (HEMIS). Synthetic data only.
-- See src/services/studentRegistry.ts for how a real integration would replace it.
CREATE TABLE IF NOT EXISTS student_registry (
  student_number TEXT PRIMARY KEY,
  university     TEXT NOT NULL,
  active         BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS categories (
  id   SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS businesses (
  id      SERIAL PRIMARY KEY,
  name    TEXT NOT NULL,
  city    TEXT NOT NULL,
  address TEXT
);

-- Business accounts: a user with role 'business' belongs to exactly one business and can submit offers for it.
ALTER TABLE users ADD COLUMN IF NOT EXISTS business_id INTEGER REFERENCES businesses(id) ON DELETE SET NULL;
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('student', 'admin', 'business'));

CREATE TABLE IF NOT EXISTS discounts (
  id          SERIAL PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES businesses(id),
  category_id INTEGER NOT NULL REFERENCES categories(id),
  title       TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  conditions  TEXT NOT NULL DEFAULT '',
  value_text  TEXT NOT NULL,
  start_date  DATE NOT NULL,
  end_date    DATE NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  approved_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS favourites (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  discount_id INTEGER NOT NULL REFERENCES discounts(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, discount_id)
);

CREATE INDEX IF NOT EXISTS idx_discounts_status_dates ON discounts (status, start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_discounts_category ON discounts (category_id);
CREATE INDEX IF NOT EXISTS idx_businesses_city ON businesses (lower(city));
