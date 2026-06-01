const path = require('path');
// In docker exec, env vars are present, but we try to load .env just in case, ignoring errors
try { require('dotenv').config(); } catch (e) { }

const db = require('./db');
const { parseDocument } = require('./services/documentParser');

async function run() {
    console.log('Starting script...');
    try {
        console.log('Initializing DB...');
        await db.initDatabase();
        console.log('DB Initialized.');

        const docId = 'b1dd4810-e909-4139-9595-90bafc3e5ef3';

        console.log('Fetching document...');
        const doc = await db.queryOne('SELECT * FROM documents WHERE id = $1', [docId]);
        if (!doc) {
            console.error('Doc not found');
            process.exit(1);
        }
        console.log(`Document found: ${doc.file_name}`);

        const filePath = path.join('/app/uploads', doc.file_path);
        console.log(`FilePath: ${filePath}`);

        console.log('Calling parseDocument...');
        const result = await parseDocument(filePath, doc.file_name);

        console.log('Parse complete. Result keys:', Object.keys(result));
        console.log('Content length:', result.content ? result.content.length : 0);

        if (result.success && result.content) {
            const fs = require('fs');
            // Write to final file
            fs.writeFileSync('/app/reparse_result_final.md', result.content);
            console.log('Saved to /app/reparse_result_final.md');

            console.log('Updating DB...');
            await db.query(
                `UPDATE documents SET 
                    content = $1, 
                    parse_quality = $2, 
                    updated_at = NOW()
                WHERE id = $3`,
                [result.content, result.quality?.score || 0, docId]
            );
            console.log('DB Updated.');
        } else {
            console.error('Parse failed or no content:', result);
        }
    } catch (e) {
        console.error('Script Error:', e);
    }
    console.log('Exiting...');
    process.exit(0);
}
run();
