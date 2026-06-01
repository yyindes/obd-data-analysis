const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const { query, initDatabase, closeDatabase } = require('../db');

async function check() {
    await initDatabase();
    console.log('Searching for "第9期"...');
    const rows = await query(`
    SELECT id, title, length(content) as len 
    FROM documents 
    WHERE title LIKE '%第9期%' OR title LIKE '%第09期%'
  `);
    console.log('Found:', rows);
    await closeDatabase();
}
check();
