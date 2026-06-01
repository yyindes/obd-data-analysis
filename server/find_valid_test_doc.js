require('dotenv').config();
if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = 'postgres://oa_user:oa_password_2025@localhost:5432/oa_db';
}
const fs = require('fs');
const path = require('path');
const { initDatabase, query } = require('./db');

async function findValidDoc() {
    try {
        await initDatabase();
        const docs = await query("SELECT id, title, file_path FROM documents WHERE title LIKE '%期%' LIMIT 50");
        const uploadsDir = 'f:/OA/server/uploads';

        for (const doc of docs) {
            const fullPath = path.join(uploadsDir, doc.file_path);
            if (fs.existsSync(fullPath)) {
                console.log(JSON.stringify({
                    id: doc.id,
                    title: doc.title,
                    file_path: doc.file_path,
                    exists: true
                }, null, 2));
                process.exit(0);
            }
        }
        console.log('No valid PDF found on disk');
        process.exit(1);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

findValidDoc();
