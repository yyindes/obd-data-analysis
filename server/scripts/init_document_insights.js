const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const { run, initDatabase, closeDatabase } = require('../db');

async function init() {
    try {
        console.log('Connecting to database...');
        await initDatabase();

        console.log('Creating document_insights table...');
        await run(`
      CREATE TABLE IF NOT EXISTS document_insights (
        id UUID PRIMARY KEY,
        doc_id UUID NOT NULL UNIQUE,
        analysis_json JSONB,
        summary TEXT,
        anomaly_score INTEGER,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

        // Add foreign key constraint if not exists (simplified: just rely on app logic or add later)
        // For now, simple table creation is enough.

        console.log('✅ document_insights table created successfully.');
    } catch (err) {
        console.error('❌ Error creating table:', err);
    } finally {
        await closeDatabase();
    }
}

init();
