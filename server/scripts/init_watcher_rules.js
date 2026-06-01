const { run, initDatabase } = require('../db');

async function initWatcherRules() {
  try {
    console.log('Connecting to database...');
    await initDatabase();

    console.log('Initializing watcher_rules table...');

    // Create watcher_rules table
    await run(`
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

    console.log('✅ watcher_rules table created successfully.');
    process.exit(0);
  } catch (error) {
    console.error('❌ Failed to initialize watcher_rules:', error);
    process.exit(1);
  }
}

initWatcherRules();
