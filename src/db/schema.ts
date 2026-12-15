export const DATABASE_NAME = 'keeply.db';

export const CREATE_CATEGORIES_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  icon TEXT NOT NULL,
  color TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0 CHECK(is_default IN (0, 1)),
  created_at TEXT NOT NULL
);
`;

export const CREATE_DOCUMENTS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  file_name TEXT NOT NULL,
  file_uri TEXT NOT NULL,
  file_type TEXT NOT NULL CHECK(file_type IN ('pdf', 'jpg', 'jpeg', 'png')),
  file_size INTEGER NOT NULL CHECK(file_size > 0),
  expiration_date TEXT NULL,
  reminder_days INTEGER NULL CHECK(reminder_days IS NULL OR reminder_days IN (30, 14, 7, 1)),
  notification_id TEXT NULL,
  notes TEXT NULL,
  is_favorite INTEGER NOT NULL DEFAULT 0 CHECK(is_favorite IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`;

export const CREATE_NOTIFICATIONS_LOG_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS notifications_log (
  id TEXT PRIMARY KEY NOT NULL,
  document_id TEXT NULL REFERENCES documents(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('expiring_soon', 'expired', 'system')),
  is_read INTEGER NOT NULL DEFAULT 0 CHECK(is_read IN (0, 1)),
  created_at TEXT NOT NULL
);
`;

export const CREATE_INDEXES_SQL = `
CREATE INDEX IF NOT EXISTS idx_documents_category_id ON documents(category_id);
CREATE INDEX IF NOT EXISTS idx_documents_expiration_date ON documents(expiration_date);
CREATE INDEX IF NOT EXISTS idx_documents_is_favorite ON documents(is_favorite);
CREATE INDEX IF NOT EXISTS idx_documents_updated_at ON documents(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_log_document_id ON notifications_log(document_id);
CREATE INDEX IF NOT EXISTS idx_notifications_log_is_read ON notifications_log(is_read);
`;

export const SCHEMA_DDL_STATEMENTS: readonly string[] = [
  CREATE_CATEGORIES_TABLE_SQL,
  CREATE_DOCUMENTS_TABLE_SQL,
  CREATE_NOTIFICATIONS_LOG_TABLE_SQL,
  CREATE_INDEXES_SQL,
] as const;
