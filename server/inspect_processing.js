require('dotenv').config();
if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = 'postgres://oa_user:oa_password_2025@localhost:5432/oa_db';
}
const { initDatabase, query } = require('./db');

async function inspectDocs() {
    try {
        await initDatabase();
        const docs = await query("SELECT title, file_path, processing_info FROM documents WHERE title LIKE '%周报%' LIMIT 5");
        console.log(JSON.stringify(docs, null, 2));
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

inspectDocs();
