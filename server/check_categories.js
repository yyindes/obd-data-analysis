
const { query } = require('./db');

async function checkCategories() {
    try {
        const cats = await query('SELECT DISTINCT name FROM categories');
        console.log('Categories:', cats.map(c => c.name));

        // Also check what's in document embeddings metadata if possible
        // but db query is easier.

        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

checkCategories();
