
const path = require('path');
const fs = require('fs');
try { require('dotenv').config(); } catch (e) { }
const db = require('./db');
const { parseDocument } = require('./services/documentParser');

async function batchReparse() {
    try {
        console.log('📦 Connected to DB for Batch Reparse...');
        await db.initDatabase();

        // Select ALL documents first to debug
        const sql = `SELECT id, file_name, file_path FROM documents ORDER BY created_at DESC`;
        console.log('Executing query:', sql);

        const res = await db.query(sql);
        console.log('Query Result Keys:', Object.keys(res));
        if (res.rows) console.log('Rows count:', res.rows.length);
        if (Array.isArray(res)) console.log('Res is array, length:', res.length);

        // Support both pg result and direct rows
        let rows = res.rows || (Array.isArray(res) ? res : []);

        // Filter for PDFs
        const allCount = rows.length;
        rows = rows.filter(r => r.file_name && r.file_name.toLowerCase().endsWith('.pdf'));

        console.log(`📋 Found ${rows.length} PDF documents (Total docs: ${allCount}).`);

        for (let i = 0; i < rows.length; i++) {
            const doc = rows[i];
            console.log(`\n[${i + 1}/${rows.length}] Processing: ${doc.file_name} (${doc.id})...`);

            let filePath = doc.file_path;
            if (!filePath) {
                console.log('  ⚠️ No file path, skipping.');
                continue;
            }

            if (!filePath.startsWith('/app')) {
                filePath = path.join('/app/uploads', path.basename(filePath));
            }

            if (fs.existsSync(filePath)) {
                console.log(`  📄 File exists at ${filePath}, parsing...`);
                try {
                    // parseDocument(filePath, originalName)
                    const result = await parseDocument(filePath, doc.file_name);

                    if (result.success) {
                        console.log(`  ✅ Success! Length: ${result.content.length}`);

                        await db.query(`
                        UPDATE documents 
                        SET content = $1, 
                            updated_at = NOW(),
                            processing_info = $2,
                            parse_quality = $3
                        WHERE id = $4
                    `, [
                            result.content,
                            result.processingInfo || {},
                            result.quality?.score || 0,
                            doc.id
                        ]);
                        console.log(`  💾 DB Updated.`);
                    } else {
                        console.log(`  ❌ Parse failed: ${result.error}`);
                    }
                } catch (err) {
                    console.error(`  ⚠️ Parsing exception:`, err.message);
                }
            } else {
                console.log(`  ⚠️ File not found at ${filePath}, skipping.`);
            }
        }

        console.log('\n🎉 Batch re-parse complete.');
        process.exit(0);
    } catch (err) {
        console.error('Batch error:', err);
        process.exit(1);
    }
}

batchReparse();
