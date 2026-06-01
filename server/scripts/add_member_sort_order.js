const path = require('path');
require('dotenv').config({
    path: path.join(__dirname, '..', '..', '.env')
});
const db = require('../db');

async function main() {
    try {
        await db.initDatabase();

        // Check if column exists
        const check = await db.queryOne(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'project_members' AND column_name = 'sort_order'
    `);

        if (check) {
            console.log('✅ Column sort_order already exists');
            process.exit(0);
        }

        // Add column
        await db.run(`
      ALTER TABLE project_members 
      ADD COLUMN sort_order INTEGER DEFAULT 0
    `);

        console.log('✅ Successfully added sort_order column to project_members');
        process.exit(0);
    } catch (err) {
        console.error('❌ Error:', err);
        process.exit(1);
    }
}
main();
