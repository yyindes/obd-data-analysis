require('dotenv').config();
if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = 'postgres://oa_user:oa_password_2025@localhost:5432/oa_db';
}
const { initDatabase, queryOne } = require('./db');

async function getDoc() {
    try {
        await initDatabase();
        const doc = await queryOne("SELECT id, title, file_path, content FROM documents WHERE title LIKE '%第2期%' AND title LIKE '%117%'");
        if (doc) {
            console.log('ID:', doc.id);
            console.log('Title:', doc.title);
            console.log('FilePath:', doc.file_path);
            console.log('ContentSnippet:', doc.content.substring(0, 1000));
        } else {
            console.log('Document not found');
        }
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

getDoc();
