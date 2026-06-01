-- Revised Migration: Enterprise Workflow Governance (Matching TEXT IDs)

-- 1. Proxy Approval Table
CREATE TABLE IF NOT EXISTS workflow_proxies (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL REFERENCES users(id),
    proxy_id TEXT NOT NULL REFERENCES users(id),
    start_date TIMESTAMP NOT NULL,
    end_date TIMESTAMP NOT NULL,
    is_active INTEGER DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Performance Tracking
ALTER TABLE workflow_templates ADD COLUMN IF NOT EXISTS avg_duration_hours FLOAT DEFAULT 0;
ALTER TABLE workflow_requests ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP;

-- 3. Indexes for performance
CREATE INDEX IF NOT EXISTS idx_workflow_proxies_date ON workflow_proxies (owner_id, start_date, end_date);
