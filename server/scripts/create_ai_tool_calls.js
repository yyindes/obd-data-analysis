require('dotenv').config({ path: '../.env' });
const { Pool } = require('pg');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function createTable() {
    try {
        await pool.query(`
      CREATE TABLE IF NOT EXISTS ai_tool_calls (
        id VARCHAR(50) PRIMARY KEY,
        conversation_id VARCHAR(50),
        user_id VARCHAR(50),
        tool_name VARCHAR(100) NOT NULL,
        tool_params TEXT,
        result_summary TEXT,
        success BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
        console.log('✅ ai_tool_calls table created successfully!');
        process.exit(0);
    } catch (error) {
        console.error('❌ Failed:', error.message);
        process.exit(1);
    }
}

createTable();
