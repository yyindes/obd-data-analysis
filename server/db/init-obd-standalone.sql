-- Minimal PostgreSQL schema for the standalone OBD project.
-- The OBD runtime keeps time-series telemetry in ClickHouse and uses PostgreSQL
-- for authentication, authorization, settings, and lightweight app metadata.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS departments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  parent_id TEXT REFERENCES departments(id),
  manager_id TEXT,
  description TEXT,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS roles (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  description TEXT,
  permissions TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  real_name TEXT,
  phone TEXT,
  avatar TEXT,
  department_id TEXT REFERENCES departments(id),
  role TEXT DEFAULT 'user',
  position TEXT,
  permissions TEXT DEFAULT '',
  status TEXT DEFAULT 'active',
  menu_order TEXT,
  supervisor_id TEXT REFERENCES users(id),
  additional_departments TEXT,
  notification_settings TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  device_info TEXT,
  ip_address TEXT,
  expires_at TIMESTAMP NOT NULL,
  is_revoked BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_hash ON refresh_tokens(token_hash);

CREATE TABLE IF NOT EXISTS supervisor_departments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  department_id TEXT NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, department_id)
);

CREATE TABLE IF NOT EXISTS system_config (
  id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  key TEXT UNIQUE NOT NULL,
  value TEXT,
  category TEXT DEFAULT 'general',
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS system_logs (
  id TEXT PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT,
  module TEXT,
  description TEXT,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO roles (id, name, description, permissions)
VALUES
  ('role-superadmin', 'superadmin', 'Super administrator', '*'),
  ('role-admin', 'admin', 'OBD administrator', '*'),
  ('role-user', 'user', 'Standard OBD user', 'obd:view,obd:query')
ON CONFLICT (name) DO NOTHING;

INSERT INTO departments (id, name, parent_id, description, sort_order)
VALUES
  ('dept-obd', 'OBD Operations', NULL, 'Standalone OBD project default department', 10)
ON CONFLICT (id) DO NOTHING;

INSERT INTO system_config (key, value, category, description)
VALUES
  ('enable_registration', 'true', 'security', 'Allow first-run local user registration'),
  ('company_name', 'OBD Data Analysis', 'general', 'Display company/project name'),
  ('system_name', 'OBD Data Analysis', 'general', 'Display system name'),
  ('system_logo', '/logo.png', 'general', 'System logo path'),
  ('hidden_menus', '[]', 'ui', 'Hidden menu configuration')
ON CONFLICT (key) DO NOTHING;
