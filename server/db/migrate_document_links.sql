-- 创建文档关联表
CREATE TABLE IF NOT EXISTS document_links (
    id SERIAL PRIMARY KEY,
    source_doc_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    target_doc_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    link_type VARCHAR(50) NOT NULL, -- REFERENCE, UPDATE, SUPPLEMENT, CONFLICT
    reason TEXT,
    confidence FLOAT DEFAULT 0.0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(source_doc_id, target_doc_id, link_type)
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_doc_links_source ON document_links(source_doc_id);
CREATE INDEX IF NOT EXISTS idx_doc_links_target ON document_links(target_doc_id);
