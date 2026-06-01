-- 添加用户表的附加部门字段（用于党支部、工会、纪检等可复选部门）
ALTER TABLE users ADD COLUMN IF NOT EXISTS additional_departments TEXT;
