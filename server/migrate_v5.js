const { run } = require('./db');

async function migrate() {
    try {
        console.log('🚀 Starting Phase 5 Migration...');

        await run('ALTER TABLE workflow_templates ADD COLUMN IF NOT EXISTS logic_rules JSONB;');
        console.log('✅ Added logic_rules to workflow_templates');

        await run('ALTER TABLE workflow_requests ADD COLUMN IF NOT EXISTS logic_trace JSONB;');
        console.log('✅ Added logic_trace to workflow_requests');

        await run('ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS leave_balance JSONB DEFAULT \'{"annual": 10, "sick": 10}\';');
        console.log('✅ Added leave_balance to user_profiles');

        console.log('🎉 Migration completed successfully!');
        process.exit(0);
    } catch (error) {
        console.error('❌ Migration failed:', error);
        process.exit(1);
    }
}

migrate();
