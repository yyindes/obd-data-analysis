
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), override: true });
const { initDatabase, query, queryOne, closeDatabase } = require('../db');

async function main() {
    try {
        await initDatabase();
        console.log('Testing Project Stats Queries...');

        const userId = 'user-id-placeholder'; // specific user id not needed used for query syntax check, or use a real one if needed.
        // Let's use a dummy ID '123'

        console.log('1. My Projects Count...');
        try {
            const res1 = await queryOne(`
              SELECT COUNT(DISTINCT p.id) as count 
              FROM projects p
              LEFT JOIN project_members pm ON p.id = pm.project_id
              WHERE p.manager_id = $1 OR pm.user_id = $2
            `, [userId, userId]);
            console.log('Result 1:', res1);
        } catch (e) {
            console.error('Error 1:', e.message);
        }

        console.log('2. Projects by Status...');
        try {
            const res2 = await query(`
              SELECT status, COUNT(*) as count FROM projects GROUP BY status
            `);
            console.log('Result 2:', res2);
        } catch (e) {
            console.error('Error 2:', e.message);
        }

        console.log('3. My Tasks Count...');
        try {
            const res3 = await queryOne(`
              SELECT COUNT(*) as count FROM project_tasks 
              WHERE assignee_id = $1 AND status NOT IN ('completed', 'cancelled')
            `, [userId]);
            console.log('Result 3:', res3);
        } catch (e) {
            console.error('Error 3:', e.message);
        }

        console.log('4. Due Soon Tasks...');
        try {
            const res4 = await queryOne(`
              SELECT COUNT(*) as count FROM project_tasks 
              WHERE assignee_id = $1 AND status NOT IN ('completed', 'cancelled')
              AND end_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '7 days'
            `, [userId]);
            console.log('Result 4:', res4);
        } catch (e) {
            console.error('Error 4:', e.message);
        }

        console.log('5. Overdue Tasks...');
        try {
            // Check if operator is supported
            const res5 = await queryOne(`
              SELECT COUNT(*) as count FROM project_tasks 
              WHERE assignee_id = $1 AND status NOT IN ('completed', 'cancelled')
              AND end_date < CURRENT_DATE
            `, [userId]);
            console.log('Result 5:', res5);
        } catch (e) {
            console.error('Error 5:', e.message);
        }

    } catch (err) {
        console.error('Global Error:', err);
    } finally {
        await closeDatabase();
    }
}

main();
