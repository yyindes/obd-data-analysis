require('dotenv').config();
if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = 'postgres://oa_user:oa_password_2025@localhost:5432/oa_db';
}
const fs = require('fs');
const path = require('path');
const { initDatabase, query } = require('./db');

async function mapFiles() {
    try {
        await initDatabase();
        const uploadsDir = 'f:/OA/server/uploads';
        const files = fs.readdirSync(uploadsDir).filter(f => f.endsWith('.pdf'));

        console.log(`Found ${files.length} PDFs in uploads/`);

        for (const file of files) {
            const doc = await require('./db').queryOne("SELECT id, title, file_path FROM documents WHERE file_path = $1", [file]);
            if (doc) {
                console.log(JSON.stringify(doc, null, 2));
                process.exit(0);
            }
        }

        console.log('No file in uploads/ matches a database record');
        process.exit(1);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

mapFiles();
