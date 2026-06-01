require('dotenv').config();
const db = require('./db');

async function check() {
    try {
        await db.initDatabase();
        const result = await db.query('SELECT slug FROM website_pages');
        console.log('SLUGS:', JSON.stringify(result));
    } catch (err) {
        console.error('ERROR:', err);
    } finally {
        process.exit(0);
    }
}
check();
