-- Allow current_step to hold UUIDs (Node IDs)
ALTER TABLE workflow_requests ALTER COLUMN current_step TYPE TEXT;
ALTER TABLE workflow_approvals ALTER COLUMN step TYPE TEXT;
