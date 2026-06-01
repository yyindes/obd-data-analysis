require('dotenv').config({ path: '../.env' });
const { initDatabase, closeDatabase, getDatabase } = require('../db');
const fs = require('fs');
const path = require('path');

async function runMigration() {
    try {
        await initDatabase();
        const pool = getDatabase();

        const sqlPath = path.join(__dirname, '../db/migrate_archive_security.sql');
        const sql = fs.readFileSync(sqlPath, 'utf8');

        console.log('Running archive security migration...');
        await pool.query(sql);
        console.log('✅ Archive security migration completed successfully');

    } catch (error) {
        console.error('❌ Migration failed:', error);
    } finally {
        await closeDatabase();
    }
}

runMigration();
