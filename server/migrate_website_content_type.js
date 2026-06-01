const db = require('./db');

async function migrate() {
    console.log('Starting migration: add_content_type_to_website_pages');
    try {
        // Add content_type column
        await db.query(`
            ALTER TABLE website_pages 
            ADD COLUMN IF NOT EXISTS content_type TEXT DEFAULT 'html';
        `);
        console.log('Column added.');

        // Update known JSON pages
        const jsonPages = ['testing-scope', 'testing-equipment', 'testing-standard'];
        for (const slug of jsonPages) {
            await db.query(`
                UPDATE website_pages 
                SET content_type = 'json' 
                WHERE slug = $1
            `, [slug]);
        }
        console.log('Updated JSON content types.');

    } catch (err) {
        console.error('Migration failed:', err);
    } finally {
        // We don't close the pool here as it might be used by the app, 
        // but for a standalone script we should. 
        // Assuming this is run via `node` separately.
        process.exit(0);
    }
}

migrate();
