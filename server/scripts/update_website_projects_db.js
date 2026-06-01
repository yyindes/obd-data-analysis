
const { Pool } = require('pg');

const pool = new Pool({
    connectionString: 'postgres://oa_user:oa_password_2025@localhost:5432/oa_db',
});

async function migrate() {
    const client = await pool.connect();
    try {
        console.log('Starting migration...');
        await client.query('BEGIN');

        // 1. Create website_projects table
        console.log('Creating table website_projects...');
        await client.query(`
      CREATE TABLE IF NOT EXISTS website_projects (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        created_by TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

        // 2. Add project_id to website_disclosures
        console.log('Adding project_id to website_disclosures...');
        // Check if column exists first to avoid error
        const checkRes = await client.query(`
        SELECT column_name 
        FROM information_schema.columns 
        WHERE table_name='website_disclosures' AND column_name='project_id'
    `);

        if (checkRes.rows.length === 0) {
            await client.query(`
            ALTER TABLE website_disclosures 
            ADD COLUMN project_id TEXT REFERENCES website_projects(id) ON DELETE SET NULL
        `);
            console.log('Column project_id added.');
        } else {
            console.log('Column project_id already exists.');
        }

        await client.query('COMMIT');
        console.log('Migration completed successfully.');
    } catch (e) {
        await client.query('ROLLBACK');
        console.error('Migration failed:', e);
    } finally {
        client.release();
        await pool.end();
    }
}

migrate();
