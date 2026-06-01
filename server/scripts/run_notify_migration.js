const path = require('path');
const fs = require('fs');

process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err);
    fs.writeFileSync('migration_crash.log', 'Uncaught: ' + err.toString() + '\n' + err.stack);
    process.exit(1);
});

process.on('unhandledRejection', (reason, p) => {
    console.error('Unhandled Rejection:', reason);
    fs.writeFileSync('migration_crash.log', 'Unhandled Rejection: ' + reason.toString());
    process.exit(1);
});

require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const { initDatabase, getDatabase } = require('../db');

async function migrate_notifications() {
    try {
        await initDatabase();
        const pool = getDatabase();

        const sqlPath = path.join(__dirname, '../db/migrate_notifications.sql');
        const sql = fs.readFileSync(sqlPath, 'utf8');

        console.log('Running notifications migration...');
        await pool.query(sql);
        console.log('✅ Notifications table created');

    } catch (error) {
        console.error('❌ Migration failed:', error);
        fs.writeFileSync('migration_error.log', String(error) + '\n' + (error.stack || ''), 'utf8');
    } finally {
        process.exit(0);
    }
}

migrate_notifications();
