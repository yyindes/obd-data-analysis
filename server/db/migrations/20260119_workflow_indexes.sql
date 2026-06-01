-- Add missing indexes for Workflow Performance Optimization

-- 1. Index for filtering requests by applicant (My Requests, Stats)
CREATE INDEX IF NOT EXISTS idx_workflow_requests_applicant ON workflow_requests(applicant_id);

-- 2. Index for filtering requests by status (often used with applicant_id)
CREATE INDEX IF NOT EXISTS idx_workflow_requests_status ON workflow_requests(status);

-- 3. Composite index for "Completed This Month" query
-- Query: WHERE applicant_id = $1 AND status = 'approved' AND updated_at >= ...
CREATE INDEX IF NOT EXISTS idx_workflow_requests_stats ON workflow_requests(applicant_id, status, updated_at);

-- 4. Index for joining with templates
CREATE INDEX IF NOT EXISTS idx_workflow_requests_template ON workflow_requests(template_id);

-- 5. Index for "Recent Activities" (filtering by approver)
CREATE INDEX IF NOT EXISTS idx_workflow_approvals_approver ON workflow_approvals(approver_id);

-- 6. Index for looking up approvals by request
CREATE INDEX IF NOT EXISTS idx_workflow_approvals_request ON workflow_approvals(request_id);

-- 7. Index for sorting approvals by time
CREATE INDEX IF NOT EXISTS idx_workflow_approvals_created_at ON workflow_approvals(created_at DESC);
