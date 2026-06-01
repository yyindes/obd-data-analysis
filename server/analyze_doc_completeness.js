const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function analyze() {
    const titleSearch = '成都市移动源活动水平分析周报2025年第12期';
    try {
        const res = await pool.query(
            "SELECT id, title, content, created_at FROM documents WHERE title ILIKE $1 OR title ILIKE $2 LIMIT 1",
            [`%${titleSearch}%`, `%第12期%`]
        );

        if (res.rows.length === 0) {
            console.log('Document not found.');
            return;
        }

        const doc = res.rows[0];
        console.log('--- Document Metadata ---');
        console.log(`ID: ${doc.id}`);
        console.log(`Title: ${doc.title}`);
        console.log(`Created: ${doc.created_at}`);
        console.log('\n--- Content Snippet (First 5000 chars) ---');
        console.log(doc.content ? doc.content.substring(0, 5000) : 'NULL');

        // Check for specific markers like tables or headers
        if (doc.content) {
            const tableCount = (doc.content.match(/\|---|/g) || []).length;
            const headerCount = (doc.content.match(/^#+/gm) || []).length;
            const lines = doc.content.split('\n').length;
            console.log(`\n--- Stats ---`);
            console.log(`Character count: ${doc.content.length}`);
            console.log(`Line count: ${lines}`);
            console.log(`Table markers found: ${tableCount}`);
            console.log(`Header markers found: ${headerCount}`);
        }

    } catch (err) {
        console.error('Database error:', err);
    } finally {
        await pool.end();
    }
}

analyze();
