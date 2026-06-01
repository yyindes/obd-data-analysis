process.env.DATABASE_URL = 'postgres://oa_user:oa_password_2025@localhost:5432/oa_db';
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { query, initDatabase, closeDatabase } = require('./db/index');

async function main() {
    const logFile = path.resolve(__dirname, 'debug_docs.json');
    const log = (data) => fs.appendFileSync(logFile, JSON.stringify(data, null, 2) + '\n');

    // Clear log file
    fs.writeFileSync(logFile, '');

    try {
        await initDatabase();

        const terms = ['第20期', '第21期'];
        const results = [];

        for (const term of terms) {
            const sql = `SELECT id, title, content FROM documents WHERE title LIKE '%${term}%' LIMIT 1`;
            const rows = await query(sql);
            if (rows.length > 0) {
                results.push({ term, found: true, id: rows[0].id, title: rows[0].title, contentPreview: rows[0].content.substring(0, 1000) });
            } else {
                results.push({ term, found: false });
            }
        }

        log(results);
        console.log('Done writing to file.');

    } catch (err) {
        log({ error: err.message, stack: err.stack });
    } finally {
        await closeDatabase();
    }
}

main();
