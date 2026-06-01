-- Insert Finance Workflow Templates (Asset Purchase & Expense Reimbursement)

-- 1. Asset Purchase
INSERT INTO workflow_templates (id, name, type, description, icon, steps, form_fields, created_by, is_active, created_at, category)
VALUES (
  'tpl-asset-purchase', 
  '固定资产采购', 
  'asset_purchase', 
  '申请采购新的固定资产，包括电脑、设备等。', 
  'Monitor', 
  '[{"id": "step_dept", "name": "部门主管审批", "approver_type": "manager", "managerLevel": 1}, {"id": "step_fin", "name": "财务审批", "approver_type": "role", "approver_id": "finance_manager"}]', 
  '[
    {"id": "name", "label": "资产名称", "type": "text", "required": true}, 
    {"id": "category", "label": "资产类别", "type": "select", "options": ["electronics", "furniture", "vehicle"], "required": true},
    {"id": "purchase_price", "label": "预估价格", "type": "number", "required": true},
    {"id": "department_id", "label": "使用部门", "type": "dept_select", "required": true},
    {"id": "keeper_id", "label": "保管人", "type": "user_select", "required": true}
  ]', 
  'system', 
  1, 
  NOW(),
  'finance'
) ON CONFLICT (id) DO NOTHING;

-- 2. Expense Reimbursement
INSERT INTO workflow_templates (id, name, type, description, icon, steps, form_fields, created_by, is_active, created_at, category)
VALUES (
  'tpl-expense-reimbursement', 
  '费用报销', 
  'expense_reimbursement', 
  '差旅费、招待费等各项费用报销申请。', 
  'Receipt', 
  '[{"id": "step_dept", "name": "部门主管审批", "approver_type": "manager", "managerLevel": 1}, {"id": "step_fin", "name": "财务复核", "approver_type": "role", "approver_id": "finance_specialist"}]', 
  '[
    {"id": "amount", "label": "报销金额", "type": "number", "required": true}, 
    {"id": "category", "label": "费用类型", "type": "select", "options": ["travel", "meal", "transport", "other"], "required": true},
    {"id": "description", "label": "费用说明", "type": "textarea", "required": true},
    {"id": "expense_date", "label": "发生日期", "type": "date", "required": true}
  ]', 
  'system', 
  1, 
  NOW(),
  'finance'
) ON CONFLICT (id) DO NOTHING;
