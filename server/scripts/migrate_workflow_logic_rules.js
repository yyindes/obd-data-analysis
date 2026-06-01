const { run, queryOne } = require('../db');

async function migrate() {
    console.log('🚀 Starting migration: Add logic_rules to workflow_templates...');
    try {
        // Check if column exists
        const check = await queryOne(`
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name='workflow_templates' AND column_name='logic_rules'
        `);

        if (!check) {
            await run(`ALTER TABLE workflow_templates ADD COLUMN logic_rules JSONB DEFAULT '[]'`);
            console.log('✅ Added column: logic_rules');
        } else {
            console.log('ℹ️ Column logic_rules already exists');
        }

        console.log('✅ Migration completed successfully');
    } catch (error) {
        console.error('❌ Migration failed:', error);
        process.exit(1);
    }
}

migrate();
