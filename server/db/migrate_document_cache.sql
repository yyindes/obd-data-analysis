-- 文档解析缓存优化
-- 添加文件哈希列，用于判断文件是否已变更，避免重复解析

-- 添加 file_hash 列存储文件内容哈希
ALTER TABLE documents ADD COLUMN IF NOT EXISTS file_hash TEXT;

-- 添加 parse_version 列标记解析器版本
ALTER TABLE documents ADD COLUMN IF NOT EXISTS parse_version INTEGER DEFAULT 1;

-- 添加 parse_cached_at 列记录解析时间
ALTER TABLE documents ADD COLUMN IF NOT EXISTS parse_cached_at TIMESTAMP;

-- 创建索引加速哈希查找
CREATE INDEX IF NOT EXISTS idx_documents_file_hash ON documents(file_hash);

-- 添加注释
COMMENT ON COLUMN documents.file_hash IS '文件内容MD5哈希，用于缓存判断';
COMMENT ON COLUMN documents.parse_version IS '解析器版本号，版本变更时需重新解析';
COMMENT ON COLUMN documents.parse_cached_at IS '上次解析完成时间';
