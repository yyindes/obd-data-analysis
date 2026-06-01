require('dotenv').config();
const db = require('./db/index');

async function main() {
    console.log('Start debug...');
    try {
        console.log('Initializing DB...');
        await db.initDatabase();
        console.log('DB Initialized.');

        console.log('Querying...');
        const res = await db.query('SELECT now()');
        console.log('Query result:', res);

        console.log('Querying documents...');
        const docs = await db.query("SELECT id, title FROM documents WHERE title LIKE '%移动源%' LIMIT 5");
        console.log('Docs found:', docs);

    } catch (err) {
        console.error('CRITICAL ERROR:', err);
    } finally {
        console.log('Closing DB...');
        await db.closeDatabase();
    }
}

main().catch(err => console.error('Main error:', err));
