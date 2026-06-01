require('dotenv').config();
if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = 'postgres://oa_user:oa_password_2025@localhost:5432/oa_db';
}
const { initDatabase, query } = require('./db');

async function findPartial() {
    try {
        await initDatabase();
        const docs = await query("SELECT title, file_path FROM documents WHERE file_path LIKE 'doc_%' LIMIT 20");
        console.log('--- Database Records ---');
        console.log(JSON.stringify(docs, null, 2));
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

findPartial();
