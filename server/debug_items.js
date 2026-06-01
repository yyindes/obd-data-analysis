const db = require('./db');
require('dotenv').config();

async function check() {
    try {
        await db.initDatabase();
        console.log('Querying disclosures...');
        const res = await db.query('SELECT id, title, type, sub_type, status, project_id FROM website_disclosures ORDER BY created_at DESC');
        console.log(JSON.stringify(res, null, 2));
    } catch (e) {
        console.error(e);
    } finally {
        process.exit(0);
    }
}
check();
