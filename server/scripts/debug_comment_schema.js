const path = require('path');
require('dotenv').config({
    path: path.join(__dirname, '..', '..', '.env')
});

const db = require('../db');

async function main() {
    try {
        await db.initDatabase();

        const columns = await db.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns 
      WHERE table_name = 'project_comments'
    `);

        console.log(JSON.stringify(columns, null, 2));

        process.exit(0);

    } catch (err) {
        console.error('Error:', err);
        process.exit(1);
    }
}

main();
