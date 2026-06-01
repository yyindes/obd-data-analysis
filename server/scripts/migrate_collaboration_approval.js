const { run } = require('../db');

async function migrate() {
    console.log('Migrating task_collaborations table...');
    try {
        await run(`
      ALTER TABLE task_collaborations ADD COLUMN IF NOT EXISTS requester_dept_id TEXT;
      ALTER TABLE task_collaborations ADD COLUMN IF NOT EXISTS requester_dept_approved BOOLEAN DEFAULT NULL;
      ALTER TABLE task_collaborations ADD COLUMN IF NOT EXISTS requester_dept_approver TEXT;
      ALTER TABLE task_collaborations ADD COLUMN IF NOT EXISTS requester_dept_approved_at TIMESTAMP;

      ALTER TABLE task_collaborations ADD COLUMN IF NOT EXISTS collaborator_dept_approved BOOLEAN DEFAULT NULL;
      ALTER TABLE task_collaborations ADD COLUMN IF NOT EXISTS collaborator_dept_approver TEXT;
      ALTER TABLE task_collaborations ADD COLUMN IF NOT EXISTS collaborator_dept_approved_at TIMESTAMP;
    `);
        console.log('Migration completed successfully.');
    } catch (err) {
        console.error('Migration failed:', err);
    }
}

migrate();
