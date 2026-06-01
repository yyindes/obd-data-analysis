-- Add estimated_hours to tasks if not exists
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS estimated_hours DECIMAL(8,2) DEFAULT 0;

-- Add task_id to schedules if not exists
ALTER TABLE schedules ADD COLUMN IF NOT EXISTS task_id TEXT;
ALTER TABLE schedules ADD CONSTRAINT fk_schedule_task FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL;

-- Add milestone status change trigger helper (if needed) or just use logic in routes.
-- For now, we rely on Node.js EventBus for cross-module triggers.
