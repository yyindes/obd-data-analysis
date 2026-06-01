require('dotenv').config();
if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL = 'postgres://oa_user:oa_password_2025@localhost:5432/oa_db';
}
const { initDatabase, query } = require('./db');

async function fuzzyFind() {
    try {
        await initDatabase();
        const physicalFiles = [
            'doc_009720c3-f724-46ad-a397-0eb5c7afaf85.pdf',
            'doc_02d049d7-b734-43ab-b44b-8b9e44eaeaca.pdf'
        ];

        for (const file of physicalFiles) {
            const shortName = file.substring(0, 15);
            const docs = await query("SELECT id, title, file_path FROM documents WHERE file_path LIKE $1", [`%${shortName}%`]);
            if (docs.length > 0) {
                console.log(`Match for ${file}:`);
                console.log(JSON.stringify(docs, null, 2));
                process.exit(0);
            }
        }

        console.log('No matches found for physical files in DB');
        process.exit(1);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

fuzzyFind();
