-- Add table to track who exactly needs to approve the current step
CREATE TABLE IF NOT EXISTS workflow_current_approvers (
  id SERIAL PRIMARY KEY,
  request_id TEXT NOT NULL REFERENCES workflow_requests(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id),
  role_type TEXT, -- 'user', 'role', 'manager'
  reason TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_workflow_current_approvers_req ON workflow_current_approvers(request_id);
CREATE INDEX IF NOT EXISTS idx_workflow_current_approvers_user ON workflow_current_approvers(user_id);
