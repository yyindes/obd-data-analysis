-- Database Migration: Enterprise Workflow Governance
-- Target: workflow_proxies, workflow_template_metrics

-- 1. Proxy Approval Table
CREATE TABLE IF NOT EXISTS workflow_proxies (
    id UUID PRIMARY KEY,
    owner_id UUID NOT NULL REFERENCES users(id),
    proxy_id UUID NOT NULL REFERENCES users(id),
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
