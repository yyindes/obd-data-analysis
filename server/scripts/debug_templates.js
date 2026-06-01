const db = require('../db');

async function check() {
    try {
        await db.initDatabase();
        console.log('📦 Checking workflow_templates table...');

        const rows = await db.query('SELECT id, name, type, is_active FROM workflow_templates');

        console.log(`Found ${rows.length} templates:`);
        rows.forEach(r => {
            console.log(`- [${r.id}] ${r.name} (Type: ${r.type}, Active: ${r.is_active})`);
        });

    } catch (error) {
        console.error('Check failed:', error);
    } finally {
        await db.closeDatabase();
    }
}

check();
