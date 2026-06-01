require('dotenv').config();
const { query, initDatabase } = require('./db/index'); // Importing from index requiring path adjustment if needed, but likely exports are there. 
// Wait, index.js exports initDatabase. 

async function main() {
    try {
        await initDatabase();
        console.log('Searching for Week 20/21 reports...');

        // Use a broader search to confirm
        const sql = "SELECT id, title, length(content) as len, created_at FROM documents WHERE title LIKE '%第21期%' OR title LIKE '%第20期%'";
        console.log(`Executing: ${sql}`);

        const docs = await query(sql);

        if (docs.length === 0) {
            console.log('Still no documents found. Listing ALL titles to debug:');
            const allDocs = await query("SELECT id, title FROM documents ORDER BY id DESC LIMIT 20");
            allDocs.forEach(d => console.log(`[${d.id}] ${d.title}`));
            return;
        }

        console.log(`Found ${docs.length} documents:`);
        docs.forEach(d => {
            console.log(`[${d.id}] ${d.title} (Length: ${d.len})`);
        });

        // If found, print content preview of the first one
        if (docs.length > 0) {
            const contentSql = "SELECT content FROM documents WHERE id = $1";
            const fullDoc = await query(contentSql, [docs[0].id]);
            console.log(`\n--- Content Preview of [${docs[0].id}] ---`);
            console.log(fullDoc[0].content.substring(0, 500));
        }

    } catch (err) {
        console.error('Error:', err);
    }
}

main();
