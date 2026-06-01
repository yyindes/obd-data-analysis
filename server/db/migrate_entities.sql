-- [P2] 文档实体抽取表
CREATE TABLE IF NOT EXISTS document_entities (
    id TEXT PRIMARY KEY,
    doc_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    entity_name TEXT NOT NULL,
    entity_type TEXT NOT NULL, -- 如: 地点, 车辆类型, 污染物, 标准编号
    context TEXT, -- 出现时的上下文片段
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 创建索引以加速实体检索
CREATE INDEX IF NOT EXISTS idx_entities_doc_id ON document_entities(doc_id);
CREATE INDEX IF NOT EXISTS idx_entities_name ON document_entities(entity_name);
CREATE INDEX IF NOT EXISTS idx_entities_type ON document_entities(entity_type);
