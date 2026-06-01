
const path = require('path');
require('dotenv').config({
    path: path.join(__dirname, '..', '..', '.env')
});

const { query, initDatabase } = require('../db');

async function checkTaskAssignee() {
    try {
        await initDatabase();

        // Check the specific task found earlier
        const tasks = await query(`
        SELECT id, title, creator_id, assignee_id, status
        FROM tasks 
        WHERE id = '1b8e06f5-d561-40b1-aea2-3fa8df16d1a4'
    `);
        console.log('Task Details:', JSON.stringify(tasks, null, 2));

        // Get all users to identify who is who
        const users = await query(`SELECT id, username, real_name FROM users LIMIT 10`);
        console.log('Users:', JSON.stringify(users, null, 2));

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

checkTaskAssignee();
