-- Create im_bindings table if not exists
CREATE TABLE IF NOT EXISTS im_bindings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    platform TEXT NOT NULL,
    platform_user_id TEXT NOT NULL,
    data JSONB,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, platform)
);

-- Create index for fast lookup
CREATE INDEX IF NOT EXISTS idx_im_bindings_platform ON im_bindings(platform, platform_user_id);

-- Fix workflow_templates missing column
ALTER TABLE workflow_templates ADD COLUMN IF NOT EXISTS logic_rules TEXT;
