require('dotenv').config();
if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = 'postgres://oa_user:oa_password_2025@localhost:5432/oa_db';
}
const { initDatabase, queryOne } = require('./db');

async function findTitle() {
    try {
        await initDatabase();
        const file = 'doc_009720c3-f724-46ad-a397-0eb5c7afaf85.pdf';
        const doc = await queryOne("SELECT id, title, file_path FROM documents WHERE file_path = $1", [file]);
        if (doc) {
            console.log(JSON.stringify(doc, null, 2));
        } else {
            // Try with prefix or without prefix
            console.log('No exact match. Searching for title in DB...');
            const docs = await queryOne("SELECT id, title, file_path FROM documents WHERE file_path LIKE $1", [`%${file.substring(0, 10)}%`]);
            console.log(JSON.stringify(docs, null, 2));
        }
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

findTitle();
