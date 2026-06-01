-- ============================================
-- 招聘管理系统 - 数据库迁移
-- 将信息公示的员工招聘与人事管理打通
-- ============================================

-- 1. 简历投递表（核心表）
CREATE TABLE IF NOT EXISTS job_applications (
  id TEXT PRIMARY KEY,
  disclosure_id TEXT NOT NULL REFERENCES website_disclosures(id) ON DELETE CASCADE,
  
  -- 候选人基本信息
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  expected_salary TEXT,
  
  -- 简历附件
  resume_url TEXT,
  resume_filename TEXT,
  
  -- 自我介绍
  introduction TEXT,
  
  -- 处理状态
  status TEXT DEFAULT 'pending',  -- pending/screening/interview/offer/rejected/hired
  
  -- 面试安排
  interview_time TIMESTAMP,
  interview_location TEXT,
  interviewer_id TEXT REFERENCES users(id),
  
  -- HR 评价
  hr_notes TEXT,
  score INTEGER,  -- 综合评分 0-100
  
  -- AI 分析结果
  ai_analysis JSONB,
  
  -- 时间戳
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. 为 website_disclosures 添加职位元数据字段
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'website_disclosures' AND column_name = 'job_meta'
  ) THEN
    ALTER TABLE website_disclosures ADD COLUMN job_meta JSONB;
    RAISE NOTICE '✅ Added job_meta column to website_disclosures';
  END IF;
  
  -- 添加在线投递开关
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'website_disclosures' AND column_name = 'allow_online_apply'
  ) THEN
    ALTER TABLE website_disclosures ADD COLUMN allow_online_apply BOOLEAN DEFAULT true;
    RAISE NOTICE '✅ Added allow_online_apply column to website_disclosures';
  END IF;
  
  -- 添加收到简历计数
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'website_disclosures' AND column_name = 'applications_count'
  ) THEN
    ALTER TABLE website_disclosures ADD COLUMN applications_count INTEGER DEFAULT 0;
    RAISE NOTICE '✅ Added applications_count column to website_disclosures';
  END IF;
END $$;

-- 3. 创建索引
CREATE INDEX IF NOT EXISTS idx_job_applications_disclosure 
ON job_applications(disclosure_id);

CREATE INDEX IF NOT EXISTS idx_job_applications_status 
ON job_applications(status);

CREATE INDEX IF NOT EXISTS idx_job_applications_created 
ON job_applications(created_at DESC);

-- 4. 创建触发器：自动更新投递计数
CREATE OR REPLACE FUNCTION update_applications_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE website_disclosures 
    SET applications_count = applications_count + 1
    WHERE id = NEW.disclosure_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE website_disclosures 
    SET applications_count = applications_count - 1
    WHERE id = OLD.disclosure_id;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_applications_count ON job_applications;
CREATE TRIGGER trigger_update_applications_count
AFTER INSERT OR DELETE ON job_applications
FOR EACH ROW EXECUTE FUNCTION update_applications_count();

-- 5. 打印完成信息
DO $$
BEGIN
  RAISE NOTICE '✅ 招聘管理系统迁移完成';
END $$;
