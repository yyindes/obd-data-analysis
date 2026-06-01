-- Insert Task Acceptance Workflow Template
INSERT INTO workflow_templates (id, name, type, description, icon, steps, form_fields, created_by, is_active, created_at, category)
VALUES (
  'tpl-task-acceptance', 
  '任务交付验收', 
  'task_acceptance', 
  '当任务执行人点击完成时自动触发，由任务创建人进行验收。', 
  'ClipboardCheck', 
  '[{"id": 1, "name": "任务验收", "approver_type": "specific", "approver_id": "CREATOR", "can_edit": true}]', 
  '[{"id": "deliverables", "label": "交付成果", "type": "textarea", "required": true}, {"id": "task_id", "label": "关联任务ID", "type": "hidden", "required": true}]', 
  'system', 
  1, 
  NOW(),
  'administrative'
) ON CONFLICT (id) DO NOTHING;
