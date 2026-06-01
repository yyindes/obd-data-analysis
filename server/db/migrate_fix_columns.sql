-- 数据库迁移脚本：修复缺失的列
-- 运行方式: psql -d oa_db -U oa_user -f migrate_fix_columns.sql

-- 1. 为 announcements 表添加 is_important 列
ALTER TABLE announcements ADD COLUMN IF NOT EXISTS is_important BOOLEAN DEFAULT FALSE;

-- 2. 为 workflow_requests 表添加 creator_id 列
ALTER TABLE workflow_requests ADD COLUMN IF NOT EXISTS creator_id UUID REFERENCES users(id);

-- 3. 为 tasks 表添加 progress 列（之前日志中的错误）
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS progress INTEGER DEFAULT 0;

-- 4. 更新 workflow_requests 中的 creator_id（如果存在 user_id 列）
UPDATE workflow_requests 
SET creator_id = user_id 
WHERE creator_id IS NULL AND user_id IS NOT NULL;
