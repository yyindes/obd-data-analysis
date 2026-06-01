-- 创建或更新文档洞察表 (Watcher Agent Output)
CREATE TABLE IF NOT EXISTS document_insights (
    id TEXT PRIMARY KEY,
    doc_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    analysis_json JSONB,
    summary TEXT,
    anomaly_score INTEGER DEFAULT 0,
    metrics JSONB,
    key_findings TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 确保外键具有 ON DELETE CASCADE
-- 如果表已存在但外键没有级联删除，需要删除重建约束
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'document_insights_doc_id_fkey'
    ) THEN
        ALTER TABLE document_insights DROP CONSTRAINT document_insights_doc_id_fkey;
        ALTER TABLE document_insights ADD CONSTRAINT document_insights_doc_id_fkey 
            FOREIGN KEY (doc_id) REFERENCES documents(id) ON DELETE CASCADE;
    END IF;
END $$;
