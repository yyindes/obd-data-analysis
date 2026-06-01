require('dotenv').config();
if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = 'postgres://oa_user:oa_password_2025@localhost:5432/oa_db';
}
const fs = require('fs');
const path = require('path');
const { initDatabase, query } = require('./db');

async function syncCheck() {
    try {
        await initDatabase();
        const uploadsDir = 'f:/OA/server/uploads';
        const physicalFiles = new Set(fs.readdirSync(uploadsDir).filter(f => f.endsWith('.pdf')));

        console.log(`Total physical PDFs: ${physicalFiles.size}`);

        const docs = await query("SELECT title, file_path FROM documents");
        console.log(`Total DB records: ${docs.length}`);

        let found = 0;
        for (const doc of docs) {
            if (physicalFiles.has(doc.file_path)) {
                console.log(`[MATCH] ${doc.title} -> ${doc.file_path}`);
                found++;
                if (found >= 5) break;
            }
        }

        if (found === 0) {
            console.log('No direct matches found. Checking for partial matches or path issues...');
            // Check if DB paths are full paths while uploads is just names
            for (const doc of docs) {
                const baseName = path.basename(doc.file_path);
                if (physicalFiles.has(baseName)) {
                    console.log(`[PARTIAL MATCH] ${doc.title} -> ${baseName}`);
                    found++;
                }
            }
        }

        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

syncCheck();
