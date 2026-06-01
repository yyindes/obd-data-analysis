const fs = require('fs');
const path = require('path');
const { initDatabase, query } = require('./db/database-pg');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

async function applyIndexes() {
    try {
        console.log('🚀 Starting Index Application...');

        // Initialize DB connection
        await initDatabase();

        // Read SQL file
        const sqlPath = path.join(__dirname, 'db', 'migrations', '20260119_workflow_indexes.sql');
        const sql = fs.readFileSync(sqlPath, 'utf8');

        console.log(`📂 Reading SQL from: ${sqlPath}`);

        // Split by semicolon (rough split, assuming no semicolons in comments/strings for now or just run as whole block if pg supports it)
        // pg driver usually supports multiple statements in one query call if formatted right, or we can just pass the whole string.
        // Let's try passing the whole string first.

        await query(sql);

        console.log('✅ Successfully applied workflow indexes!');
        process.exit(0);
    } catch (error) {
        console.error('❌ Index application failed:', error);
        process.exit(1);
    }
}

applyIndexes();
