require('dotenv').config();
if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = 'postgres://oa_user:oa_password_2025@localhost:5432/oa_db';
}
const { initDatabase, queryOne } = require('./db');
const fs = require('fs');

async function getDocContent() {
    try {
        await initDatabase();
        const doc = await queryOne("SELECT title, content, original_content FROM documents WHERE title LIKE '%第2期%' AND title LIKE '%117%'");
        if (doc) {
            let output = '--- TITLE ---\n' + doc.title + '\n\n';
            output += '--- PROCESSED CONTENT ---\n' + doc.content + '\n\n';
            output += '--- RAW CONTENT ---\n' + doc.original_content + '\n';
            fs.writeFileSync('doc_comparison_utf8.txt', output, 'utf8');
            console.log('Saved to doc_comparison_utf8.txt');
        }
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

getDocContent();
