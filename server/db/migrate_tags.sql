-- Create tags table
CREATE TABLE IF NOT EXISTS tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(50) NOT NULL UNIQUE,
  color VARCHAR(50) DEFAULT 'blue',
  type VARCHAR(20) DEFAULT 'custom', -- 'system' or 'custom'
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create task_tags association table
CREATE TABLE IF NOT EXISTS task_tags (
  task_id TEXT REFERENCES tasks(id) ON DELETE CASCADE,
  tag_id UUID REFERENCES tags(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (task_id, tag_id)
);

-- Insert some default tags
INSERT INTO tags (name, color, type) VALUES 
('Bug', 'red', 'system'),
('Feature', 'green', 'system'),
('Urgent', 'orange', 'system')
ON CONFLICT (name) DO NOTHING;
