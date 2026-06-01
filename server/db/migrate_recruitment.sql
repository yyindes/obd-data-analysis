-- 招聘职位表
CREATE TABLE IF NOT EXISTS job_positions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  department TEXT NOT NULL,
  location TEXT DEFAULT '成都',
  type TEXT DEFAULT 'full_time',
  salary_min INTEGER,
  salary_max INTEGER,
  description TEXT,
  requirements TEXT,
  status TEXT DEFAULT 'open',
  applicants_count INTEGER DEFAULT 0,
  created_by TEXT REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 候选人表
CREATE TABLE IF NOT EXISTS job_candidates (
  id TEXT PRIMARY KEY,
  position_id TEXT REFERENCES job_positions(id),
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  resume_url TEXT,
  status TEXT DEFAULT 'screening',
  interview_time TIMESTAMP,
  notes TEXT,
  created_by TEXT REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_job_positions_status ON job_positions(status);
CREATE INDEX IF NOT EXISTS idx_job_candidates_position ON job_candidates(position_id);
CREATE INDEX IF NOT EXISTS idx_job_candidates_status ON job_candidates(status);
