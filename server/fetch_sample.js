require('dotenv').config();
if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = 'postgres://oa_user:oa_password_2025@localhost:5432/oa_db';
}
const { initDatabase, queryOne } = require('./db');

async function getDocContent() {
    try {
        await initDatabase();
        const doc = await queryOne("SELECT title, content, original_content FROM documents WHERE title LIKE '%第2期%' AND title LIKE '%117%'");
        if (doc) {
            console.log('--- RAW START ---');
            console.log(doc.original_content);
            console.log('--- RAW END ---');
            console.log('--- PROCESSED START ---');
            console.log(doc.content);
            console.log('--- PROCESSED END ---');
        }
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

getDocContent();
