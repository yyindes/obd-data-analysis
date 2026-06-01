-- PostgreSQL + pgvector 初始化脚本
-- OA系统数据库结构

-- 启用pgvector扩展
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============ 组织架构 ============

-- 部门表
CREATE TABLE IF NOT EXISTS departments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  parent_id TEXT REFERENCES departments(id),
  manager_id TEXT,
  description TEXT,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 角色表
CREATE TABLE IF NOT EXISTS roles (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  description TEXT,
  permissions TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 用户表
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  real_name TEXT,
  phone TEXT,
  avatar TEXT,
  department_id TEXT REFERENCES departments(id),
  role TEXT DEFAULT 'user',
  position TEXT,
  permissions TEXT DEFAULT '',
  status TEXT DEFAULT 'active',
  menu_order TEXT,
  supervisor_id TEXT REFERENCES users(id),  -- 上级负责人
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 任务协作审批表
CREATE TABLE IF NOT EXISTS task_collaborations (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  collaborator_id TEXT NOT NULL REFERENCES users(id),
  department_id TEXT REFERENCES departments(id),
  status TEXT DEFAULT 'pending',  -- pending/approved/rejected
  reason TEXT,  -- 申请/驳回原因
  approved_by TEXT REFERENCES users(id),
  approved_at TIMESTAMP,
  created_by TEXT REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============ 工作流审批 ============

CREATE TABLE IF NOT EXISTS workflow_templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  description TEXT,
  steps TEXT NOT NULL,
  form_fields TEXT,
  is_active INTEGER DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS workflow_requests (
  id TEXT PRIMARY KEY,
  template_id TEXT NOT NULL REFERENCES workflow_templates(id),
  applicant_id TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  form_data TEXT,
  current_step INTEGER DEFAULT 0,
  status TEXT DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS workflow_approvals (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL REFERENCES workflow_requests(id),
  approver_id TEXT NOT NULL REFERENCES users(id),
  step INTEGER NOT NULL,
  action TEXT NOT NULL,
  comment TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============ 任务管理 ============

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  assignee_id TEXT REFERENCES users(id),
  creator_id TEXT NOT NULL REFERENCES users(id),
  priority TEXT DEFAULT 'medium',
  status TEXT DEFAULT 'pending',
  due_date TIMESTAMP,
  completed_at TIMESTAMP,
  parent_id TEXT,
  -- 全生命周期扩展字段
  progress INTEGER DEFAULT 0,  -- 进度百分比 0-100
  work_hours DECIMAL(5,1) DEFAULT 0,  -- 工时记录
  result TEXT,  -- 任务成果/交付物描述
  reviewed_by TEXT REFERENCES users(id),  -- 验收人
  reviewed_at TIMESTAMP,  -- 验收时间
  review_comment TEXT,  -- 验收评语
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 任务评论表
CREATE TABLE IF NOT EXISTS task_comments (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id),
  content TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 任务附件表
CREATE TABLE IF NOT EXISTS task_attachments (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size INTEGER,
  file_type TEXT,
  uploaded_by TEXT REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 任务操作日志表
CREATE TABLE IF NOT EXISTS task_logs (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id),
  action TEXT NOT NULL,  -- created/updated/assigned/status_changed/commented/attached/submitted/reviewed
  old_value TEXT,
  new_value TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 任务进度节点表
CREATE TABLE IF NOT EXISTS task_progress_nodes (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_by TEXT REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============ 公告通知 ============

CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  type TEXT DEFAULT 'notice',
  priority TEXT DEFAULT 'normal',
  author_id TEXT NOT NULL REFERENCES users(id),
  is_top INTEGER DEFAULT 0,
  publish_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expire_at TIMESTAMP,
  status TEXT DEFAULT 'published',
  view_count INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS announcement_reads (
  id TEXT PRIMARY KEY,
  announcement_id TEXT NOT NULL REFERENCES announcements(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  read_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(announcement_id, user_id)
);

CREATE TABLE IF NOT EXISTS announcement_attachments (
  id TEXT PRIMARY KEY,
  announcement_id TEXT NOT NULL REFERENCES announcements(id),
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_size INTEGER,
  file_type TEXT,
  uploaded_by TEXT REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============ 日程管理 ============

CREATE TABLE IF NOT EXISTS schedules (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  location TEXT,
  start_time TIMESTAMP NOT NULL,
  end_time TIMESTAMP NOT NULL,
  all_day INTEGER DEFAULT 0,
  type TEXT DEFAULT 'meeting',
  creator_id TEXT NOT NULL REFERENCES users(id),
  reminder INTEGER DEFAULT 15,
  repeat_type TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS schedule_participants (
  id TEXT PRIMARY KEY,
  schedule_id TEXT NOT NULL REFERENCES schedules(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  status TEXT DEFAULT 'pending',
  UNIQUE(schedule_id, user_id)
);

-- ============ 知识库 ============

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  parent_id TEXT REFERENCES categories(id),
  description TEXT,
  icon TEXT,
  color TEXT DEFAULT '#3B82F6',
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  original_content TEXT,  -- P0: 原文保留字段
  summary TEXT,
  category_id TEXT REFERENCES categories(id),
  author_id TEXT NOT NULL REFERENCES users(id),
  tags TEXT,
  file_path TEXT,
  file_name TEXT,
  file_type TEXT,
  file_size INTEGER,
  view_count INTEGER DEFAULT 0,
  is_published INTEGER DEFAULT 1,
  parse_quality INTEGER DEFAULT 0,  -- 解析质量分数
  processing_info JSONB,  -- P0-P3处理信息
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS favorites (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  document_id TEXT NOT NULL REFERENCES documents(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, document_id)
);

-- ============ AI助手对话 ============

CREATE TABLE IF NOT EXISTS ai_conversations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  title TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ai_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES ai_conversations(id),
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  tool_call TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- AI工具调用记录（用于统计）
CREATE TABLE IF NOT EXISTS ai_tool_calls (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  tool_name TEXT NOT NULL,
  params TEXT,
  success INTEGER DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============ 设备管理 ============

CREATE TABLE IF NOT EXISTS equipment_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  parent_id TEXT REFERENCES equipment_categories(id),
  description TEXT,
  icon TEXT,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS equipment_status (
  id TEXT PRIMARY KEY,
  key TEXT UNIQUE NOT NULL,
  label TEXT NOT NULL,
  color TEXT DEFAULT 'gray',
  bg_color TEXT DEFAULT 'bg-gray-100',
  text_color TEXT DEFAULT 'text-gray-700',
  dot_color TEXT DEFAULT 'bg-gray-500',
  is_system INTEGER DEFAULT 0,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS equipments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL,
  category_id TEXT REFERENCES equipment_categories(id),
  model TEXT,
  brand TEXT,
  specifications TEXT,
  purchase_date DATE,
  purchase_price DECIMAL(12,2),
  warranty_date DATE,
  supplier TEXT,
  location TEXT,
  custodian_id TEXT REFERENCES users(id),
  status TEXT DEFAULT 'normal',
  qrcode TEXT,
  images TEXT,
  description TEXT,
  created_by TEXT REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS equipment_maintenance (
  id TEXT PRIMARY KEY,
  equipment_id TEXT NOT NULL REFERENCES equipments(id),
  type TEXT NOT NULL,
  description TEXT,
  cost DECIMAL(12,2),
  start_date DATE,
  end_date DATE,
  status TEXT DEFAULT 'pending',
  handler_id TEXT REFERENCES users(id),
  result TEXT,
  attachments TEXT,
  created_by TEXT REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS equipment_borrow (
  id TEXT PRIMARY KEY,
  equipment_id TEXT NOT NULL REFERENCES equipments(id),
  borrower_id TEXT NOT NULL REFERENCES users(id),
  borrow_date TIMESTAMP NOT NULL,
  expected_return_date TIMESTAMP,
  actual_return_date TIMESTAMP,
  purpose TEXT,
  status TEXT DEFAULT 'borrowed',
  approver_id TEXT REFERENCES users(id),
  return_condition TEXT,
  remarks TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS equipment_scrap (
  id TEXT PRIMARY KEY,
  equipment_id TEXT NOT NULL REFERENCES equipments(id),
  reason TEXT NOT NULL,
  scrap_date DATE,
  residual_value DECIMAL(12,2),
  disposal_method TEXT,
  status TEXT DEFAULT 'pending',
  approver_id TEXT REFERENCES users(id),
  attachments TEXT,
  created_by TEXT REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS equipment_maintenance_plan (
  id TEXT PRIMARY KEY,
  equipment_id TEXT NOT NULL REFERENCES equipments(id),
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  cycle_type TEXT NOT NULL,
  cycle_value INTEGER,
  next_date DATE,
  last_date DATE,
  description TEXT,
  is_active INTEGER DEFAULT 1,
  created_by TEXT REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============ 邮件系统 ============

CREATE TABLE IF NOT EXISTS email_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  imap_host TEXT NOT NULL,
  imap_port INTEGER DEFAULT 993,
  imap_secure INTEGER DEFAULT 1,
  smtp_host TEXT NOT NULL,
  smtp_port INTEGER DEFAULT 465,
  smtp_secure INTEGER DEFAULT 1,
  company_domain TEXT,
  is_configured INTEGER DEFAULT 0,
  updated_by TEXT REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS email_accounts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id),
  email TEXT NOT NULL,
  password TEXT,
  display_name TEXT,
  is_active INTEGER DEFAULT 1,
  last_sync_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============ 项目管理 ============

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT UNIQUE,
  description TEXT,
  status TEXT DEFAULT 'planning',
  priority TEXT DEFAULT 'medium',
  type TEXT DEFAULT 'internal',
  start_date DATE,
  end_date DATE,
  actual_start_date DATE,
  actual_end_date DATE,
  progress INTEGER DEFAULT 0,
  budget DECIMAL(12,2) DEFAULT 0,
  actual_cost DECIMAL(12,2) DEFAULT 0,
  manager_id TEXT REFERENCES users(id),
  department_id TEXT REFERENCES departments(id),
  parent_id TEXT,
  cover_image TEXT,
  tags TEXT,
  is_template INTEGER DEFAULT 0,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS project_members (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  role TEXT DEFAULT 'member',
  join_date DATE DEFAULT CURRENT_DATE,
  leave_date DATE,
  workload INTEGER DEFAULT 100,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(project_id, user_id)
);

CREATE TABLE IF NOT EXISTS project_milestones (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  name TEXT NOT NULL,
  description TEXT,
  due_date DATE,
  actual_date DATE,
  status TEXT DEFAULT 'pending',
  deliverables TEXT,
  sort_order INTEGER DEFAULT 0,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS project_tasks (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  parent_id TEXT,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'pending',
  priority TEXT DEFAULT 'medium',
  type TEXT DEFAULT 'task',
  assignee_id TEXT REFERENCES users(id),
  start_date DATE,
  end_date DATE,
  actual_start_date DATE,
  actual_end_date DATE,
  estimated_hours DECIMAL(8,2),
  actual_hours DECIMAL(8,2),
  progress INTEGER DEFAULT 0,
  sort_order INTEGER DEFAULT 0,
  milestone_id TEXT REFERENCES project_milestones(id),
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS project_documents (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  name TEXT NOT NULL,
  description TEXT,
  file_url TEXT,
  file_size INTEGER,
  file_type TEXT,
  category TEXT DEFAULT 'general',
  version TEXT DEFAULT '1.0',
  uploaded_by TEXT NOT NULL REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS project_risks (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  name TEXT NOT NULL,
  description TEXT,
  category TEXT DEFAULT 'other',
  probability TEXT DEFAULT 'medium',
  impact TEXT DEFAULT 'medium',
  status TEXT DEFAULT 'identified',
  mitigation_plan TEXT,
  contingency_plan TEXT,
  owner_id TEXT REFERENCES users(id),
  identified_date DATE DEFAULT CURRENT_DATE,
  response_date DATE,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS project_costs (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  planned_amount DECIMAL(12,2) DEFAULT 0,
  actual_amount DECIMAL(12,2) DEFAULT 0,
  cost_date DATE,
  status TEXT DEFAULT 'planned',
  invoice_no TEXT,
  attachments TEXT,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS project_changes (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  change_type TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  impact TEXT,
  status TEXT DEFAULT 'pending',
  requested_by TEXT NOT NULL REFERENCES users(id),
  approved_by TEXT REFERENCES users(id),
  requested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  approved_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS project_activities (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  details TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS project_comments (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  task_id TEXT REFERENCES project_tasks(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  content TEXT NOT NULL,
  parent_id TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============ RAG向量表 (pgvector) ============

CREATE TABLE IF NOT EXISTS document_embeddings (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  chunk_text TEXT NOT NULL,
  embedding vector(1024),
  metadata JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(document_id, chunk_index)
);

-- 创建向量索引（IVFFlat用于大规模检索）
CREATE INDEX IF NOT EXISTS idx_embeddings_vector ON document_embeddings 
USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- 创建常用查询索引
CREATE INDEX IF NOT EXISTS idx_documents_category ON documents(category_id);
CREATE INDEX IF NOT EXISTS idx_documents_author ON documents(author_id);
CREATE INDEX IF NOT EXISTS idx_tasks_assignee ON tasks(assignee_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_schedules_creator ON schedules(creator_id);
CREATE INDEX IF NOT EXISTS idx_schedules_time ON schedules(start_time, end_time);
CREATE INDEX IF NOT EXISTS idx_equipments_status ON equipments(status);
CREATE INDEX IF NOT EXISTS idx_equipments_category ON equipments(category_id);

-- ============ 初始化默认数据 ============

-- 默认角色
INSERT INTO roles (id, name, description, permissions) VALUES
  ('role-admin', '系统管理员', '拥有所有权限', '*'),
  ('role-manager', '部门经理', '部门管理权限', 'dept:*,workflow:approve,task:*'),
  ('role-employee', '普通员工', '基本操作权限', 'workflow:apply,task:view,doc:view')
ON CONFLICT (id) DO NOTHING;

-- 默认部门（企业组织架构）
INSERT INTO departments (id, name, parent_id, sort_order) VALUES
  ('dept-company', '总公司', NULL, 0),
  ('dept-supervisory', '监事会', 'dept-company', 1),
  ('dept-board', '董事会', 'dept-company', 2),
  ('dept-party', '党支部', 'dept-company', 3),
  ('dept-management', '经理层', 'dept-board', 4),
  ('dept-union', '工会', 'dept-party', 5),
  ('dept-discipline', '纪检', 'dept-party', 6),
  ('dept-admin', '行政管理部', 'dept-management', 10),
  ('dept-business', '事业发展部', 'dept-management', 11),
  ('dept-testing', '检测事业部', 'dept-management', 12),
  ('dept-hr', '党群人事部', 'dept-management', 13),
  ('dept-finance', '财务管理部', 'dept-management', 14),
  ('dept-engineering', '工程及资产管理部', 'dept-management', 15),
  ('dept-audit', '审计风控部', 'dept-management', 16),
  ('dept-tech', '科技运营部', 'dept-management', 17)
ON CONFLICT (id) DO NOTHING;

-- 默认知识库分类
INSERT INTO categories (id, name, description, icon, color, sort_order) VALUES
  ('cat-1', '公司制度', '公司各项规章制度', '📑', '#3B82F6', 0),
  ('cat-2', '技术文档', '技术规范和文档', '💻', '#10B981', 1),
  ('cat-3', '培训资料', '员工培训学习资料', '📚', '#8B5CF6', 2),
  ('cat-4', '项目案例', '成功项目案例分享', '💼', '#F59E0B', 3)
ON CONFLICT (id) DO NOTHING;

-- 默认设备分类
INSERT INTO equipment_categories (id, name, parent_id, description, icon, sort_order) VALUES
  ('eqcat-1', '光化学烟雾箱', NULL, '光化学烟雾箱及相关配件', '🔬', 1),
  ('eqcat-2', '分析检测仪器', NULL, '气体分析、粒子检测等仪器', '📊', 2),
  ('eqcat-3', '采样设备', NULL, '气体采样、液体采样设备', '🧪', 3),
  ('eqcat-4', '环境监测设备', NULL, '温湿度、光照、压力等监测', '🌡️', 4),
  ('eqcat-5', '计算机设备', NULL, '电脑、服务器、工作站', '🖥️', 5),
  ('eqcat-6', '安全设备', NULL, '通风、消防、应急设备', '🛡️', 6),
  ('eqcat-7', '辅助设备', NULL, '电源、气源、管路等', '🔧', 7),
  ('eqcat-8', '其他设备', NULL, '其他实验室设备', '📦', 8)
ON CONFLICT (id) DO NOTHING;

-- 默认设备状态
INSERT INTO equipment_status (id, key, label, bg_color, text_color, dot_color, is_system, sort_order) VALUES
  ('status-1', 'normal', '正常', 'bg-green-100', 'text-green-700', 'bg-green-500', 1, 1),
  ('status-2', 'borrowed', '借用中', 'bg-blue-100', 'text-blue-700', 'bg-blue-500', 1, 2),
  ('status-3', 'maintenance', '维护中', 'bg-yellow-100', 'text-yellow-700', 'bg-yellow-500', 1, 3),
  ('status-4', 'scrapping', '待报废', 'bg-orange-100', 'text-orange-700', 'bg-orange-500', 1, 4),
  ('status-5', 'scrapped', '已报废', 'bg-gray-100', 'text-gray-500', 'bg-gray-400', 1, 5)
ON CONFLICT (id) DO NOTHING;

-- 默认工作流模板
INSERT INTO workflow_templates (id, name, type, description, steps, form_fields) VALUES
  ('wf-leave', '请假申请', 'leave', '员工请假审批流程', 
   '[{"name":"部门经理审批","approver_type":"manager"},{"name":"人事部审批","approver_type":"hr"}]',
   '[{"name":"leave_type","label":"请假类型","type":"select","options":["年假","事假","病假","调休"]},{"name":"start_date","label":"开始日期","type":"date"},{"name":"end_date","label":"结束日期","type":"date"},{"name":"reason","label":"请假事由","type":"textarea"}]'),
  ('wf-expense', '报销申请', 'expense', '费用报销审批流程',
   '[{"name":"部门经理审批","approver_type":"manager"},{"name":"财务部审批","approver_type":"finance"}]',
   '[{"name":"expense_type","label":"报销类型","type":"select","options":["差旅费","交通费","餐费","办公用品","其他"]},{"name":"amount","label":"金额","type":"number"},{"name":"description","label":"报销说明","type":"textarea"}]')
ON CONFLICT (id) DO NOTHING;

-- ============ 人事管理模块 ============

-- 员工档案表
CREATE TABLE IF NOT EXISTS employee_profiles (
  id TEXT PRIMARY KEY,
  user_id TEXT UNIQUE NOT NULL REFERENCES users(id),
  employee_no TEXT,
  id_card TEXT,
  gender TEXT,
  birth_date DATE,
  native_place TEXT,
  education TEXT,
  major TEXT,
  graduate_school TEXT,
  hire_date DATE,
  probation_end_date DATE,
  regular_date DATE,
  contract_start DATE,
  contract_end DATE,
  contract_type TEXT,
  emergency_contact TEXT,
  emergency_phone TEXT,
  bank_name TEXT,
  bank_account TEXT,
  social_security_no TEXT,
  housing_fund_no TEXT,
  political_status TEXT,
  is_party_member INTEGER DEFAULT 0,
  party_join_date DATE,
  status TEXT DEFAULT 'active',
  leave_date DATE,
  leave_reason TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 考勤记录表
CREATE TABLE IF NOT EXISTS attendance_records (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  date DATE NOT NULL,
  check_in_time TIMESTAMP,
  check_out_time TIMESTAMP,
  check_in_status TEXT,
  check_out_status TEXT,
  work_hours DECIMAL(5,2),
  overtime_hours DECIMAL(5,2) DEFAULT 0,
  leave_hours DECIMAL(5,2) DEFAULT 0,
  remark TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 绩效考核表
CREATE TABLE IF NOT EXISTS performance_reviews (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  period TEXT NOT NULL,
  year INTEGER NOT NULL,
  quarter INTEGER,
  month INTEGER,
  reviewer_id TEXT REFERENCES users(id),
  self_score DECIMAL(5,2),
  review_score DECIMAL(5,2),
  final_score DECIMAL(5,2),
  grade TEXT,
  self_evaluation TEXT,
  reviewer_comment TEXT,
  status TEXT DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- KPI指标表
CREATE TABLE IF NOT EXISTS performance_kpis (
  id TEXT PRIMARY KEY,
  review_id TEXT NOT NULL REFERENCES performance_reviews(id),
  name TEXT NOT NULL,
  weight DECIMAL(5,2),
  target_value TEXT,
  actual_value TEXT,
  score DECIMAL(5,2),
  comment TEXT
);

-- ============ 党建管理模块 ============

-- 党员信息表
CREATE TABLE IF NOT EXISTS party_members (
  id TEXT PRIMARY KEY,
  user_id TEXT UNIQUE NOT NULL REFERENCES users(id),
  party_branch TEXT,
  join_date DATE,
  become_formal_date DATE,
  member_type TEXT DEFAULT 'formal',
  position TEXT,
  status TEXT DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 党费缴纳记录
CREATE TABLE IF NOT EXISTS party_dues (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES party_members(id),
  year INTEGER NOT NULL,
  month INTEGER NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  status TEXT DEFAULT 'unpaid',
  paid_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 组织生活记录
CREATE TABLE IF NOT EXISTS party_activities (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  type TEXT NOT NULL,
  activity_date TIMESTAMP NOT NULL,
  location TEXT,
  content TEXT,
  organizer_id TEXT REFERENCES users(id),
  participants_count INTEGER DEFAULT 0,
  status TEXT DEFAULT 'planned',
  minutes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 党建学习资料
CREATE TABLE IF NOT EXISTS party_learning (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  content TEXT,
  attachment_url TEXT,
  is_required INTEGER DEFAULT 0,
  publisher_id TEXT REFERENCES users(id),
  view_count INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============ 财务管理模块 ============

-- 预算表
CREATE TABLE IF NOT EXISTS budgets (
  id TEXT PRIMARY KEY,
  department_id TEXT REFERENCES departments(id),
  year INTEGER NOT NULL,
  category TEXT NOT NULL,
  total_amount DECIMAL(15,2) NOT NULL,
  used_amount DECIMAL(15,2) DEFAULT 0,
  status TEXT DEFAULT 'draft',
  created_by TEXT REFERENCES users(id),
  approved_by TEXT REFERENCES users(id),
  approved_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 费用报销表
CREATE TABLE IF NOT EXISTS expenses (
  id TEXT PRIMARY KEY,
  applicant_id TEXT NOT NULL REFERENCES users(id),
  expense_type TEXT NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  description TEXT,
  receipt_count INTEGER DEFAULT 0,
  attachments TEXT,
  status TEXT DEFAULT 'pending',
  approver_id TEXT REFERENCES users(id),
  approve_comment TEXT,
  approved_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 资产表
CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  asset_code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  brand TEXT,
  model TEXT,
  purchase_date DATE,
  purchase_price DECIMAL(15,2),
  current_value DECIMAL(15,2),
  department_id TEXT REFERENCES departments(id),
  keeper_id TEXT REFERENCES users(id),
  location TEXT,
  status TEXT DEFAULT 'in_use',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============ 行政管理模块 ============

-- 会议室表
CREATE TABLE IF NOT EXISTS meeting_rooms (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  location TEXT,
  capacity INTEGER,
  facilities TEXT,
  status TEXT DEFAULT 'available',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 会议表
CREATE TABLE IF NOT EXISTS meetings (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  room_id TEXT REFERENCES meeting_rooms(id),
  organizer_id TEXT NOT NULL REFERENCES users(id),
  start_time TIMESTAMP NOT NULL,
  end_time TIMESTAMP NOT NULL,
  description TEXT,
  participants TEXT,
  minutes TEXT,
  status TEXT DEFAULT 'scheduled',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 车辆表
CREATE TABLE IF NOT EXISTS vehicles (
  id TEXT PRIMARY KEY,
  plate_number TEXT UNIQUE NOT NULL,
  brand TEXT,
  model TEXT,
  purchase_date DATE,
  insurance_expire DATE,
  inspection_expire DATE,
  mileage INTEGER DEFAULT 0,
  status TEXT DEFAULT 'available',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 用车申请表
CREATE TABLE IF NOT EXISTS vehicle_applications (
  id TEXT PRIMARY KEY,
  vehicle_id TEXT REFERENCES vehicles(id),
  applicant_id TEXT NOT NULL REFERENCES users(id),
  purpose TEXT NOT NULL,
  start_time TIMESTAMP NOT NULL,
  end_time TIMESTAMP NOT NULL,
  destination TEXT,
  status TEXT DEFAULT 'pending',
  approver_id TEXT REFERENCES users(id),
  approved_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 办公用品表
CREATE TABLE IF NOT EXISTS office_supplies (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  unit TEXT NOT NULL,
  stock_quantity INTEGER DEFAULT 0,
  min_quantity INTEGER DEFAULT 0,
  unit_price DECIMAL(10,2),
  status TEXT DEFAULT 'normal',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 用品申请表
CREATE TABLE IF NOT EXISTS supply_applications (
  id TEXT PRIMARY KEY,
  applicant_id TEXT NOT NULL REFERENCES users(id),
  items TEXT NOT NULL,
  status TEXT DEFAULT 'pending',
  approver_id TEXT REFERENCES users(id),
  approved_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 测试会议室
INSERT INTO meeting_rooms (id, name, location, capacity, facilities, status) VALUES
  ('room-1', '大会议室', '3楼301', 30, '投影仪,白板,视频会议系统', 'available'),
  ('room-2', '小会议室A', '2楼201', 10, '投影仪,白板', 'available'),
  ('room-3', '小会议室B', '2楼202', 8, '白板', 'available')
ON CONFLICT (id) DO NOTHING;

-- 打印完成信息
DO $$
BEGIN
  RAISE NOTICE '✅ PostgreSQL + pgvector 数据库初始化完成';
END $$;

-- ============ 只读用户（安全层） ============

-- 创建只读用户（防止 AI 幻觉导致误操作）
DO $$
BEGIN
  -- 创建只读角色
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'oa_readonly') THEN
    CREATE ROLE oa_readonly;
  END IF;
  
  -- 创建只读用户
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'oa_reader') THEN
    CREATE USER oa_reader WITH PASSWORD 'oa_readonly_2025';
    GRANT oa_readonly TO oa_reader;
  END IF;
  
  -- 授予只读权限
  GRANT CONNECT ON DATABASE oa_db TO oa_readonly;
  GRANT USAGE ON SCHEMA public TO oa_readonly;
  GRANT SELECT ON ALL TABLES IN SCHEMA public TO oa_readonly;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO oa_readonly;
  
  RAISE NOTICE '✅ 只读用户 oa_reader 创建完成';
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE '⚠️ 只读用户创建跳过: %', SQLERRM;
END $$;

-- ============ 官网管理模块 ============

-- 官网轮播图表
CREATE TABLE IF NOT EXISTS website_banners (
  id TEXT PRIMARY KEY,
  title TEXT,
  subtitle TEXT,
  image_url TEXT NOT NULL,
  link TEXT,
  sort_order INTEGER DEFAULT 0,
  is_active INTEGER DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 官网新闻资讯表
CREATE TABLE IF NOT EXISTS website_news (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  summary TEXT,
  content TEXT,
  image_url TEXT,
  views INTEGER DEFAULT 0,
  is_published INTEGER DEFAULT 1,
  publish_date DATE DEFAULT CURRENT_DATE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 官网信息公示表
CREATE TABLE IF NOT EXISTS website_disclosures (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  type TEXT NOT NULL, 
  sub_type TEXT,      
  status TEXT DEFAULT '进行中',
  publish_date DATE DEFAULT CURRENT_DATE,
  content TEXT,       
  files JSONB,        
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
