require('dotenv').config();
if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = 'postgres://oa_user:oa_password_2025@localhost:5432/oa_db';
}
const { initDatabase, queryOne } = require('./db');

async function getDocDetail() {
    try {
        await initDatabase();
        const doc = await queryOne("SELECT title, content, original_content, processing_info, parse_quality FROM documents WHERE title LIKE '%第2期%' AND title LIKE '%117%'");
        if (doc) {
            console.log('--- Evaluation Data ---');
            console.log('Title:', doc.title);
            console.log('Quality Score:', doc.parse_quality);
            console.log('--- Processed Content (First 2000 chars) ---');
            console.log(doc.content ? doc.content.substring(0, 2000) : 'NULL');
            console.log('--- Original Content (First 2000 chars) ---');
            console.log(doc.original_content ? doc.original_content.substring(0, 2000) : 'NULL');
            console.log('--- Processing Info ---');
            console.log(JSON.stringify(doc.processing_info, null, 2));
        }
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

getDocDetail();
