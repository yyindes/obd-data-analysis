
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), override: true });
const { initDatabase, run, closeDatabase } = require('../db');

async function migrate() {
    try {
        await initDatabase();

        console.log('Adding manager_id to departments...');
        await run('ALTER TABLE departments ADD COLUMN IF NOT EXISTS manager_id TEXT');

        console.log('Adding supervisor_id to users...');
        await run('ALTER TABLE users ADD COLUMN IF NOT EXISTS supervisor_id TEXT REFERENCES users(id)');

        console.log('Adding real_name to users...');
        await run('ALTER TABLE users ADD COLUMN IF NOT EXISTS real_name TEXT');


        console.log('Migration complete.');
    } catch (error) {
        console.error('Migration failed:', error);
    } finally {
        await closeDatabase();
    }
}

migrate();
