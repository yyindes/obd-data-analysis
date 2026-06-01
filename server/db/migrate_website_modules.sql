-- Website Banners
CREATE TABLE IF NOT EXISTS website_banners (
    id TEXT PRIMARY KEY,
    title TEXT,
    subtitle TEXT,
    image_url TEXT,
    link TEXT,
    sort_order INTEGER DEFAULT 0,
    is_active INTEGER DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Website News
CREATE TABLE IF NOT EXISTS website_news (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    category TEXT,
    summary TEXT,
    content TEXT,
    image_url TEXT,
    is_published INTEGER DEFAULT 1,
    publish_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    views INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Website Disclosures
CREATE TABLE IF NOT EXISTS website_disclosures (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    type TEXT,
    sub_type TEXT,
    status TEXT,
    publish_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    content TEXT,
    files TEXT, -- JSON string
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Website Messages
CREATE TABLE IF NOT EXISTS website_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    company TEXT,
    content TEXT,
    status TEXT DEFAULT 'pending', -- pending, processed
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
