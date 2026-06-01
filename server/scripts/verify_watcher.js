const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const { query, initDatabase, closeDatabase } = require('../db');

async function verify() {
    try {
        await initDatabase();
        console.log('Checking document_insights...');
        const rows = await query('SELECT * FROM document_insights ORDER BY created_at DESC');
        console.log(`Found ${rows.length} insights.`);

        if (rows.length > 0) {
            console.log(' Latest Insight:');
            console.log(' Summary:', rows[0].summary);
            console.log(' Anomaly Score:', rows[0].anomaly_score);
            console.log(' Metrics:', JSON.stringify(rows[0].analysis_json.metrics, null, 2));
        } else {
            console.log('No insights generated yet. Watcher might be processing or failed.');

            // Debug: check if there are candidates
            const candidates = await query(`
            SELECT d.id, d.title 
            FROM documents d
            LEFT JOIN document_insights di ON d.id::text = di.doc_id::text
            WHERE di.id IS NULL
            AND length(d.content) > 100
        `);
            console.log(`Pending documents: ${candidates.length}`);
        }

    } catch (err) {
        console.error('Verify failed:', err);
    } finally {
        await closeDatabase();
    }
}

verify();
