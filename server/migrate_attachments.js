const { run } = require('./db');
const { v4: uuidv4 } = require('uuid');

async function migrate() {
    try {
        console.log('Starting migration for workflow_attachments...');
        await run(`
            CREATE TABLE IF NOT EXISTS workflow_attachments (
                id TEXT PRIMARY KEY,
                request_id TEXT NOT NULL REFERENCES workflow_requests(id) ON DELETE CASCADE,
                file_name TEXT NOT NULL,
                file_path TEXT NOT NULL,
                file_size INTEGER,
                file_type TEXT,
                uploaded_by TEXT NOT NULL REFERENCES users(id),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);
        console.log('✅ workflow_attachments table created successfully.');
        process.exit(0);
    } catch (error) {
        console.error('❌ Migration failed:', error);
        process.exit(1);
    }
}

migrate();
