-- 添加任务进度节点表
-- 运行方式: psql -d your_database -f migrate_progress_nodes.sql

CREATE TABLE IF NOT EXISTS task_progress_nodes (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_by TEXT REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_progress_nodes_task ON task_progress_nodes(task_id);
