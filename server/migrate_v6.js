const { run } = require('./db');

async function migrate() {
    try {
        console.log('🚀 Starting Phase 6 Migration...');

        // 1. Link Projects to Finance Budgets
        await run('ALTER TABLE projects ADD COLUMN IF NOT EXISTS budget_id TEXT REFERENCES budgets(id);');
        console.log('✅ Added budget_id to projects');

        // 2. Link Expenses to Projects (Direct Cost)
        await run('ALTER TABLE expenses ADD COLUMN IF NOT EXISTS project_id TEXT REFERENCES projects(id);');
        console.log('✅ Added project_id to expenses');

        // 3. Asset Depreciation Tracking
        await run('ALTER TABLE assets ADD COLUMN IF NOT EXISTS depreciation_rate FLOAT DEFAULT 0.2;'); // 20% annual
        console.log('✅ Added depreciation_rate to assets');

        console.log('🎉 Phase 6 Migration completed successfully!');
        process.exit(0);
    } catch (error) {
        console.error('❌ Migration failed:', error);
        process.exit(1);
    }
}

migrate();
