const path = require('path');
const dotenv = require('dotenv');

// Load from project root .env
const envPath = path.resolve(__dirname, '../../.env');
dotenv.config({ path: envPath });

const { initDatabase, query, closeDatabase } = require('../db');

async function checkHierarchy() {
    try {
        await initDatabase();

        let currentId = 'dept-tech';
        console.log(`Tracing path for ID: ${currentId}`);

        while (currentId) {
            const dept = await query('SELECT * FROM departments WHERE id = $1', [currentId]);
            if (dept.length === 0) {
                console.log(`❌ ERROR: Department ${currentId} NOT FOUND in database! Chain broken.`);
                break;
            }
            const d = dept[0];
            console.log(`-> Found: ${d.name} (${d.id}), Parent: ${d.parent_id}`);

            if (currentId === d.parent_id) {
                console.log(`❌ ERROR: Cycle detected, parent is self.`);
                break;
            }
            currentId = d.parent_id;
        }

    } catch (e) {
        console.error('Error:', e);
    } finally {
        await closeDatabase();
    }
}

checkHierarchy();
