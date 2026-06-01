-- Migration: Phase 7 Enterprise Extensions
-- 1. Table for tracking form data versions
CREATE TABLE IF NOT EXISTS workflow_request_versions (
    id TEXT PRIMARY KEY,
    request_id TEXT NOT NULL REFERENCES workflow_requests(id) ON DELETE CASCADE,
    version_number INTEGER NOT NULL,
    form_data TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by TEXT REFERENCES users(id)
);

-- 2. Index for performance
CREATE INDEX IF NOT EXISTS idx_workflow_versions_request ON workflow_request_versions(request_id);

-- 3. Add node selection state tracking to requests if needed (optional, using form_data normally)
-- But we might need to store who was selected for a 'self_select' node.
-- Handled via current_approvers usually.
