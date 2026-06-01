-- 创建结构化指标表
CREATE TABLE IF NOT EXISTS document_metrics (
    id SERIAL PRIMARY KEY,
    document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    metric_name VARCHAR(255) NOT NULL,
    metric_value NUMERIC,
    unit VARCHAR(50),
    time_period VARCHAR(100),
    raw_context TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 创建索引以加速查询
CREATE INDEX IF NOT EXISTS idx_metric_name ON document_metrics(metric_name);
CREATE INDEX IF NOT EXISTS idx_metric_doc_id ON document_metrics(document_id);
