const path = require('path');
require(path.join(__dirname, 'server/node_modules/dotenv')).config({ path: path.join(__dirname, '.env') });
const db = require('./server/db');
const { parseDocument } = require('./server/services/documentParser');

async function run() {
    try {
        await db.initDatabase();
        const docId = 'b1dd4810-e909-4139-9595-90bafc3e5ef3'; // Quality 64 doc
        const doc = await db.queryOne('SELECT * FROM documents WHERE id = $1', [docId]);
        if (!doc) {
            console.error('Doc not found');
            process.exit(1);
        }

        const filePath = path.join(__dirname, 'server/uploads', doc.file_path);
        console.log('Reparsing', filePath);

        const result = await parseDocument(filePath, doc.file_name);
        console.log('Result Success:', result.success);
        console.log('Provider:', result.provider);
        console.log('OCR:', result.ocr);
        console.log('Content Length:', result.content?.length);

        if (result.success && result.content) {
            const fs = require('fs');
            fs.writeFileSync('reparse_output.md', result.content);
            console.log('Output saved to reparse_output.md');
        }
    } catch (e) {
        console.error('Error:', e);
    }
    process.exit(0);
}
run();
