const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const { initDatabase, getDatabase } = require('../db');
const fs = require('fs');

async function migrate_memory() {
    try {
        await initDatabase();
        const pool = getDatabase();

        const sqlPath = path.join(__dirname, '../db/migrate_memory.sql');
        const sql = fs.readFileSync(sqlPath, 'utf8');

        console.log('Running memory migration...');
        await pool.query(sql);
        console.log('✅ User memories table created');

    } catch (error) {
        console.error('❌ Migration failed:', error);
        fs.writeFileSync('migration_error_mem.log', String(error), 'utf8');
    } finally {
        process.exit(0);
    }
}

migrate_memory();
