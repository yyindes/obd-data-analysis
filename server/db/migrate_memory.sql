-- 用户长期记忆表
CREATE TABLE IF NOT EXISTS user_memories (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,          -- 记忆文本 (e.g. "用户关注柴油车排放")
  category TEXT DEFAULT 'fact',   -- fact, preference, summary
  embedding vector(1024),         -- 向量数据 (与 bge-m3 维度一致)
  source_session_id TEXT,         -- 来源会话ID
  importance INTEGER DEFAULT 1,   -- 重要程度 1-5
  last_accessed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_memories_user ON user_memories(user_id);
-- 向量索引 (HNSW)
CREATE INDEX IF NOT EXISTS idx_memories_embedding ON user_memories USING hnsw (embedding vector_cosine_ops);
