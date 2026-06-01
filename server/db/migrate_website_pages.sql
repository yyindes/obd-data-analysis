CREATE TABLE IF NOT EXISTS website_pages (
    slug VARCHAR(50) PRIMARY KEY,
    title VARCHAR(100) NOT NULL,
    content TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Initial data for 'about' and 'cooperation'
INSERT INTO website_pages (slug, title, content)
VALUES 
    ('about', '关于我们', '<h2>关于我们</h2><p>请输入公司简介内容...</p>'),
    ('cooperation', '招商合作', '<h2>招商合作</h2><p>请输入招商合作信息...</p>')
ON CONFLICT (slug) DO NOTHING;
