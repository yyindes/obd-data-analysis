const db = require('../db');
require('dotenv').config();

async function migrate() {
    try {
        await db.initDatabase();
        console.log('Starting migration: Adding type to website_projects...');

        // Check if column exists
        const check = await db.query(`
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name='website_projects' AND column_name='type'
        `);

        if (check.length === 0) {
            await db.query(`ALTER TABLE website_projects ADD COLUMN type VARCHAR(50) DEFAULT 'procurement'`);
            console.log('Added type column to website_projects.');

            // Optional: Index
            await db.query(`CREATE INDEX idx_website_projects_type ON website_projects(type)`);
            console.log('Added index on type.');
        } else {
            console.log('Column type already exists.');
        }

        console.log('Migration completed successfully.');
        process.exit(0);
    } catch (err) {
        console.error('Migration failed:', err);
        process.exit(1);
    }
}

migrate();
