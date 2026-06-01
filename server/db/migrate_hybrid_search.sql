-- 启用 trigram 扩展支持中文模糊匹配
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 为 chunk_text 创建 GIN 索引，支持快速关键词和中文字符串匹配
CREATE INDEX IF NOT EXISTS idx_document_embeddings_trgm ON document_embeddings USING GIN (chunk_text gin_trgm_ops);
