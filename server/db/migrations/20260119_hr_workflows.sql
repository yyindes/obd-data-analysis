-- Insert HR Workflow Template (Personnel Change)

INSERT INTO workflow_templates (id, name, type, description, icon, steps, form_fields, created_by, is_active, created_at, category)
VALUES (
  'tpl-personnel-change', 
  '人事异动申请', 
  'personnel_change', 
  '员工入职、离职、调岗、调薪等异动申请。', 
  'UserCheck', 
  '[{"id": "step_dept", "name": "部门主管审批", "approver_type": "manager", "managerLevel": 1}, {"id": "step_hr", "name": "人事审批", "approver_type": "role", "approver_id": "hr_manager"}]', 
  '[
    {"id": "target_user_id", "label": "异动员工", "type": "user_select", "required": true}, 
    {"id": "change_type", "label": "异动类型", "type": "select", "options": ["promotion", "transfer", "salary_adjustment", "resignation"], "required": true},
    {"id": "new_department_id", "label": "新部门", "type": "dept_select", "required": false},
    {"id": "new_position", "label": "新岗位", "type": "text", "required": false},
    {"id": "new_salary_level", "label": "薪资调整", "type": "text", "required": false},
    {"id": "effective_date", "label": "生效日期", "type": "date", "required": true},
    {"id": "reason", "label": "异动原因", "type": "textarea", "required": true}
  ]', 
  'system', 
  1, 
  NOW(),
  'hr'
) ON CONFLICT (id) DO NOTHING;
