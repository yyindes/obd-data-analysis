require('dotenv').config();
if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = 'postgres://oa_user:oa_password_2025@localhost:5432/oa_db';
}
const fs = require('fs');
const path = require('path');
const { initDatabase, query } = require('./db');

async function debugFiles() {
    try {
        await initDatabase();
        const uploadsDir = 'f:/OA/server/uploads';
        const physicalFiles = fs.readdirSync(uploadsDir).filter(f => f.endsWith('.pdf'));

        console.log('--- Sample Physical Files (First 5) ---');
        console.log(physicalFiles.slice(0, 5));

        const docs = await query("SELECT title, file_path FROM documents LIMIT 5");
        console.log('\n--- Sample DB Records (First 5) ---');
        console.log(JSON.stringify(docs, null, 2));

        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

debugFiles();
