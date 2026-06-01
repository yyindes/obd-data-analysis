const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const { query, initDatabase, closeDatabase } = require('../db');

async function check() {
    await initDatabase();
    const res = await query(`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'documents' AND column_name = 'id'
  `);
    console.log('documents.id type:', res[0]);

    const res2 = await query(`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'document_insights' AND column_name = 'doc_id'
  `);
    console.log('document_insights.doc_id type:', res2[0]);

    await closeDatabase();
}
check();
