-- Task Module Full Enhancement Migration
-- Version: 2026-01-19
-- Creates tables and fields for: dependencies, watchers, recurring tasks

-- ===========================================
-- 1. Task Dependencies Table
-- ===========================================
CREATE TABLE IF NOT EXISTS task_dependencies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    depends_on UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    dependency_type VARCHAR(20) DEFAULT 'finish_to_start',
    lag_days INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by UUID REFERENCES users(id),
    CONSTRAINT no_self_dependency CHECK (task_id != depends_on),
    CONSTRAINT unique_dependency UNIQUE(task_id, depends_on)
);

CREATE INDEX IF NOT EXISTS idx_task_dependencies_task_id ON task_dependencies(task_id);
CREATE INDEX IF NOT EXISTS idx_task_dependencies_depends_on ON task_dependencies(depends_on);

COMMENT ON TABLE task_dependencies IS '任务依赖关系表';
COMMENT ON COLUMN task_dependencies.dependency_type IS '依赖类型: finish_to_start, start_to_start, finish_to_finish, start_to_finish';
COMMENT ON COLUMN task_dependencies.lag_days IS '延迟天数（正数为延迟，负数为提前）';

-- ===========================================
-- 2. Task Watchers Table (关注者)
-- ===========================================
CREATE TABLE IF NOT EXISTS task_watchers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    notify_on_change BOOLEAN DEFAULT true,
    notify_on_comment BOOLEAN DEFAULT true,
    notify_on_status BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_watcher UNIQUE(task_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_task_watchers_task_id ON task_watchers(task_id);
CREATE INDEX IF NOT EXISTS idx_task_watchers_user_id ON task_watchers(user_id);

COMMENT ON TABLE task_watchers IS '任务关注者表';

-- ===========================================
-- 3. Tasks Table Extensions (Recurring & Mentions)
-- ===========================================
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS recurrence_rule TEXT;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS recurrence_end DATE;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS parent_recurring_id UUID REFERENCES tasks(id);
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS last_generated_at TIMESTAMP;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS is_recurring_template BOOLEAN DEFAULT false;

COMMENT ON COLUMN tasks.recurrence_rule IS 'iCal RRULE格式的周期规则';
COMMENT ON COLUMN tasks.recurrence_end IS '周期结束日期';
COMMENT ON COLUMN tasks.parent_recurring_id IS '指向周期模板任务';
COMMENT ON COLUMN tasks.is_recurring_template IS '是否为周期任务模板';

-- ===========================================
-- 4. Task Mentions Table (@提及)
-- ===========================================
CREATE TABLE IF NOT EXISTS task_mentions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    comment_id UUID REFERENCES task_comments(id) ON DELETE CASCADE,
    mentioned_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mentioned_by UUID NOT NULL REFERENCES users(id),
    is_read BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_mention UNIQUE(comment_id, mentioned_user_id)
);

CREATE INDEX IF NOT EXISTS idx_task_mentions_task_id ON task_mentions(task_id);
CREATE INDEX IF NOT EXISTS idx_task_mentions_user_id ON task_mentions(mentioned_user_id);

COMMENT ON TABLE task_mentions IS '评论@提及记录表';

-- ===========================================
-- 5. Auto-execute on next DB init
-- ===========================================
