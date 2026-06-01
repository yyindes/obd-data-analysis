const { query } = require('./db');

async function main() {
    try {
        console.log('Fetching documents...');
        const docs = await query("SELECT id, title, content FROM documents WHERE title LIKE '%移动源%' ORDER BY created_at DESC LIMIT 5");

        if (docs.length === 0) {
            console.log('No documents found.');
            return;
        }

        console.log(`Found ${docs.length} documents:`);
        docs.forEach(d => {
            console.log(`\n--- [${d.id}] ${d.title} ---`);
            console.log(d.content.substring(0, 1000)); // Print first 1000 chars
            console.log('\n--------------------------\n');
        });
    } catch (err) {
        console.error('Error:', err);
    }
}

main();
