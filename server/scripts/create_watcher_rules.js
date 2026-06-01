require('dotenv').config({ path: '../.env' });
const { Pool } = require('pg');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function createTable() {
    try {
        await pool.query(`
      CREATE TABLE IF NOT EXISTS watcher_rules (
        id VARCHAR(50) PRIMARY KEY,
        user_id VARCHAR(50) NOT NULL,
        name VARCHAR(100),
        description TEXT,
        condition_script TEXT NOT NULL,
        action_type VARCHAR(50) DEFAULT 'notification',
        action_payload TEXT,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        last_triggered_at TIMESTAMP
      )
    `);
        console.log('✅ watcher_rules table created successfully!');
        process.exit(0);
    } catch (error) {
        console.error('❌ Failed:', error.message);
        process.exit(1);
    }
}

createTable();
