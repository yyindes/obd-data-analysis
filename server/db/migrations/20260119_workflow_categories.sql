-- Add category and icon columns to workflow_templates
ALTER TABLE workflow_templates ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'general';
ALTER TABLE workflow_templates ADD COLUMN IF NOT EXISTS icon TEXT;

-- Update existing templates with reasonable defaults based on type/name
UPDATE workflow_templates SET category = 'hr', icon = 'UserCheck' WHERE type = 'leave' OR name LIKE '%请假%';
UPDATE workflow_templates SET category = 'hr', icon = 'UserPlus' WHERE type = 'recruitment' OR name LIKE '%招聘%';
UPDATE workflow_templates SET category = 'hr', icon = 'Briefcase' WHERE name LIKE '%入职%' OR name LIKE '%转正%';

UPDATE workflow_templates SET category = 'finance', icon = 'DollarSign' WHERE type = 'reimbursement' OR name LIKE '%报销%';
UPDATE workflow_templates SET category = 'finance', icon = 'CreditCard' WHERE type = 'payment' OR name LIKE '%付款%';
UPDATE workflow_templates SET category = 'finance', icon = 'PieChart' WHERE name LIKE '%预算%';

UPDATE workflow_templates SET category = 'admin', icon = 'FileText' WHERE name LIKE '%通用%';
UPDATE workflow_templates SET category = 'admin', icon = 'Truck' WHERE name LIKE '%用车%';
UPDATE workflow_templates SET category = 'admin', icon = 'Package' WHERE name LIKE '%物品%';
UPDATE workflow_templates SET category = 'admin', icon = 'Stamp' WHERE name LIKE '%用印%';

-- Add status check constraint extension for 'draft' if strictly constrained (usually it is just TEXT, but good to note)
-- Postgres doesn't enforce ENUMs on TEXT unless check constraint exists. 
-- Checking workflow_requests status. Assuming it is TEXT without constraint or we need to add one?
-- Usually users define it as TEXT default 'pending'. We will just trust the app logic for now.
