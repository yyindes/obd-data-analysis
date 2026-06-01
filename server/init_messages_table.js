require('dotenv').config({ path: '../.env' });
const db = require('./db');
const fs = require('fs');
const path = require('path');

async function migrate() {
    try {
        console.log('Connecting to database...');
        await db.initDatabase();

        console.log('Reading migration file...');
        const sql = fs.readFileSync(path.join(__dirname, 'db', 'migrate_messages_table.sql'), 'utf8');

        console.log('Executing migration...');
        await db.query(sql);

        console.log('Migration completed successfully.');
        process.exit(0);
    } catch (err) {
        console.error('Migration failed:', err);
        process.exit(1);
    }
}

migrate();
