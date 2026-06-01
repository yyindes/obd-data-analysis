require('dotenv').config({ path: require('path').join(__dirname, '../../.env'), override: true });
const { query, initDatabase, closeDatabase } = require('../db');

async function migrate() {
    try {
        console.log('Starting tags migration...');
        // Initialize Database
        await initDatabase();

        const statements = [
            `CREATE TABLE IF NOT EXISTS tags (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(50) NOT NULL UNIQUE,
        color VARCHAR(50) DEFAULT 'blue',
        type VARCHAR(20) DEFAULT 'custom',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`,
            // Note: task_id is TEXT to match tasks.id
            `CREATE TABLE IF NOT EXISTS task_tags (
        task_id TEXT REFERENCES tasks(id) ON DELETE CASCADE,
        tag_id UUID REFERENCES tags(id) ON DELETE CASCADE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (task_id, tag_id)
      )`,
            `INSERT INTO tags (name, color, type) VALUES 
        ('Bug', 'red', 'system'),
        ('Feature', 'green', 'system'),
        ('Urgent', 'orange', 'system')
       ON CONFLICT (name) DO NOTHING`
        ];

        for (const statement of statements) {
            console.log('Executing SQL...');
            await query(statement);
        }

        console.log('Migration completed successfully.');
    } catch (error) {
        console.error('Migration failed:', JSON.stringify(error, null, 2));
        if (error.stack) console.error(error.stack);
        process.exit(1);
    } finally {
        await closeDatabase();
        process.exit(0);
    }
}

migrate();
