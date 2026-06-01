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
