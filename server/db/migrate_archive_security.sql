-- Migration: Add security and sourcing fields to documents table
-- To support private archives and hierarchical mirroring

-- Add is_private flag (0: public, 1: private)
ALTER TABLE documents ADD COLUMN IF NOT EXISTS is_private INTEGER DEFAULT 0;

-- Add source_module (e.g., 'tasks', 'projects', 'workflows')
ALTER TABLE documents ADD COLUMN IF NOT EXISTS source_module TEXT;

-- Add source_id (ID of the original task/project/workflow)
ALTER TABLE documents ADD COLUMN IF NOT EXISTS source_id TEXT;

-- Add source_path (mirroring path, e.g., '任务协作/任务管理')
ALTER TABLE documents ADD COLUMN IF NOT EXISTS source_path TEXT;

-- Create indexes for faster permission filtering
CREATE INDEX IF NOT EXISTS idx_documents_private ON documents(is_private);
CREATE INDEX IF NOT EXISTS idx_documents_source ON documents(source_module, source_id);
