-- Migration: Create task_templates table
-- Version: 5.2.1
-- Date: 2026-01-12

CREATE TABLE IF NOT EXISTS task_templates (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    priority TEXT DEFAULT 'medium',
    created_by TEXT REFERENCES users(id),
    is_public BOOLEAN DEFAULT false,
    use_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Add index for faster lookup
CREATE INDEX IF NOT EXISTS idx_task_templates_created_by ON task_templates(created_by);
CREATE INDEX IF NOT EXISTS idx_task_templates_public ON task_templates(is_public);

-- Add comment
COMMENT ON TABLE task_templates IS '任务模板表，用于保存常用任务模板以便快速创建';
