-- Add flow_chart column to workflow_templates for visual designer support
ALTER TABLE workflow_templates ADD COLUMN IF NOT EXISTS flow_chart TEXT;

-- Ensure form_fields column exists  
ALTER TABLE workflow_templates ADD COLUMN IF NOT EXISTS form_fields TEXT;

-- Optional: Add category and icon if missing
ALTER TABLE workflow_templates ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'general';
ALTER TABLE workflow_templates ADD COLUMN IF NOT EXISTS icon TEXT DEFAULT 'FileText';
