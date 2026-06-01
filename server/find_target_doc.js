require('dotenv').config();
if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = 'postgres://oa_user:oa_password_2025@localhost:5432/oa_db';
}
const { initDatabase, query } = require('./db');

async function findDoc() {
    try {
        await initDatabase();
        const docs = await query("SELECT id, title, file_path FROM documents WHERE title LIKE '%第2期%' AND title LIKE '%117%'");
        console.log(JSON.stringify(docs, null, 2));
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

findDoc();
