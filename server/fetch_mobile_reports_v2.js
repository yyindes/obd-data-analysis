require('dotenv').config();
const { query } = require('./db');

async function main() {
    try {
        console.log('Fetching documents...');
        // Search widely first
        const docs = await query("SELECT id, title, content FROM documents WHERE title LIKE '%移动源%' OR content LIKE '%移动源%' ORDER BY id DESC LIMIT 5");

        if (docs.length === 0) {
            console.log('No documents found with keyword mobile source.');
            const allDocs = await query("SELECT id, title FROM documents ORDER BY id DESC LIMIT 10");
            console.log('Recent 10 docs:', allDocs.map(d => d.title).join(', '));
            return;
        }

        console.log(`Found ${docs.length} documents:`);
        docs.forEach(d => {
            console.log(`\n--- [${d.id}] ${d.title} ---`);
            console.log(d.content.substring(0, 2000)); // Print enough content to analyze structure
            console.log('\n--------------------------\n');
        });
    } catch (err) {
        console.error('Error:', err);
    }
}

main();
