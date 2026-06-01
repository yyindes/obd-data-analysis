require('dotenv').config({ path: '../.env' });
const { initDatabase, closeDatabase, getDatabase } = require('../db');
const fs = require('fs');
const path = require('path');

async function runMigration() {
    try {
        await initDatabase();
        const pool = getDatabase();

        // 运行进度节点表迁移（如果表存在则会被忽略，因为SQL里用了IF NOT EXISTS）
        const sqlPath = path.join(__dirname, '../db/migrate_progress_nodes.sql');
        const sql = fs.readFileSync(sqlPath, 'utf8');

        console.log('Running progress nodes migration...');
        await pool.query(sql);
        console.log('✅ Progress nodes table migration completed');

    } catch (error) {
        console.error('❌ Migration failed:', error);
    } finally {
        await closeDatabase();
    }
}

runMigration();
