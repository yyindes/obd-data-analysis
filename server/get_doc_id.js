const db = require('./db');
(async () => {
    try {
        const path = require('path');
        require('dotenv').config({ path: path.join(__dirname, '../.env') });
        await db.initDatabase();
        const doc = await db.queryOne("SELECT id, title FROM documents WHERE title LIKE '%第32期%' ORDER BY created_at DESC LIMIT 1");
        if (!doc) {
            console.log('Document not found');
        } else {
            console.log(`ID: ${doc.id}`);
            console.log(`Title: ${doc.title}`);
        }
    } catch (e) {
        console.error(e);
    } finally {
        process.exit();
    }
})();
