-- 副总经理分管部门映射表
CREATE TABLE IF NOT EXISTS supervisor_departments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  department_id TEXT NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, department_id)
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_supervisor_depts_user ON supervisor_departments(user_id);
