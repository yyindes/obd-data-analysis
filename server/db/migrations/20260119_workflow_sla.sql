-- SLA Tracking for Workflow Requests
-- Add expected completion time and SLA configuration

-- Add SLA fields to workflow_requests
ALTER TABLE workflow_requests ADD COLUMN IF NOT EXISTS expected_at TIMESTAMP;
ALTER TABLE workflow_requests ADD COLUMN IF NOT EXISTS sla_hours INTEGER DEFAULT 24;

-- Add SLA config to workflow_templates  
ALTER TABLE workflow_templates ADD COLUMN IF NOT EXISTS sla_hours INTEGER DEFAULT 24;

-- Index for overdue queries
CREATE INDEX IF NOT EXISTS idx_workflow_requests_expected_at ON workflow_requests(expected_at) WHERE status = 'pending';
