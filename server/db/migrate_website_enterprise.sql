-- ============ 企业级官网管理增强表 ============
-- 执行方式: psql -U postgres -d oa_dev -f db/migrate_website_enterprise.sql

-- 1. 操作日志表
CREATE TABLE IF NOT EXISTS website_logs (
    id TEXT PRIMARY KEY,
    module TEXT NOT NULL,           -- banner/news/disclosure/page/message
    action TEXT NOT NULL,           -- create/update/delete/batch_delete/publish/unpublish
    target_id TEXT,                 -- 操作对象ID
    target_title TEXT,              -- 操作对象标题
    old_value TEXT,                 -- 修改前的值(JSON)
    new_value TEXT,                 -- 修改后的值(JSON)
    changes TEXT,                   -- 变更摘要
    user_id TEXT REFERENCES users(id),
    user_name TEXT,
    ip_address TEXT,
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. 内容版本历史表
CREATE TABLE IF NOT EXISTS website_content_versions (
    id TEXT PRIMARY KEY,
    module TEXT NOT NULL,           -- news/disclosure/page
    content_id TEXT NOT NULL,       -- 内容ID
    version INTEGER NOT NULL,       -- 版本号
    title TEXT,
    content TEXT,                   -- 完整内容快照
    created_by TEXT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(content_id, version)
);

-- 3. 定时发布任务表
CREATE TABLE IF NOT EXISTS website_scheduled_tasks (
    id TEXT PRIMARY KEY,
    module TEXT NOT NULL,           -- news/disclosure
    content_id TEXT NOT NULL,
    action TEXT NOT NULL,           -- publish/unpublish
    scheduled_at TIMESTAMP NOT NULL,
    executed_at TIMESTAMP,
    status TEXT DEFAULT 'pending',  -- pending/executed/cancelled
    created_by TEXT REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. 首页配置表(替代JSON存储)
CREATE TABLE IF NOT EXISTS website_home_config (
    id TEXT PRIMARY KEY,
    section TEXT NOT NULL UNIQUE,   -- services/highlights/stats
    content JSONB NOT NULL,
    updated_by TEXT REFERENCES users(id),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. SEO配置表
CREATE TABLE IF NOT EXISTS website_seo_config (
    id TEXT PRIMARY KEY,
    page_slug TEXT NOT NULL UNIQUE,
    page_name TEXT,
    title TEXT,
    description TEXT,
    keywords TEXT,
    og_image TEXT,
    updated_by TEXT REFERENCES users(id),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. 添加字段增强到现有表
DO $$
BEGIN
    -- website_banners 增强
    IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name='website_banners' AND column_name='created_by') THEN
        ALTER TABLE website_banners ADD COLUMN created_by TEXT REFERENCES users(id);
    END IF;
    IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name='website_banners' AND column_name='updated_by') THEN
        ALTER TABLE website_banners ADD COLUMN updated_by TEXT REFERENCES users(id);
    END IF;
    IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name='website_banners' AND column_name='updated_at') THEN
        ALTER TABLE website_banners ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
    END IF;

    -- website_news 增强
    IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name='website_news' AND column_name='created_by') THEN
        ALTER TABLE website_news ADD COLUMN created_by TEXT REFERENCES users(id);
    END IF;
    IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name='website_news' AND column_name='updated_by') THEN
        ALTER TABLE website_news ADD COLUMN updated_by TEXT REFERENCES users(id);
    END IF;
    IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name='website_news' AND column_name='scheduled_publish_at') THEN
        ALTER TABLE website_news ADD COLUMN scheduled_publish_at TIMESTAMP;
    END IF;

    -- website_disclosures 增强
    IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name='website_disclosures' AND column_name='created_by') THEN
        ALTER TABLE website_disclosures ADD COLUMN created_by TEXT REFERENCES users(id);
    END IF;
    IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name='website_disclosures' AND column_name='updated_by') THEN
        ALTER TABLE website_disclosures ADD COLUMN updated_by TEXT REFERENCES users(id);
    END IF;
END $$;

-- 7. 创建索引
CREATE INDEX IF NOT EXISTS idx_website_logs_module ON website_logs(module);
CREATE INDEX IF NOT EXISTS idx_website_logs_action ON website_logs(action);
CREATE INDEX IF NOT EXISTS idx_website_logs_user ON website_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_website_logs_created ON website_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_website_versions_content ON website_content_versions(content_id);
CREATE INDEX IF NOT EXISTS idx_website_scheduled_status ON website_scheduled_tasks(status, scheduled_at);
