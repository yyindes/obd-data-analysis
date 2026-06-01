
const path = require('path');
require('dotenv').config({
    path: path.join(__dirname, '..', '..', '.env')
});

const { query, initDatabase } = require('../db');

async function checkTasks() {
    try {
        await initDatabase();

        console.log('--- Recent Tasks (Last 10) ---');
        const tasks = await query(`
        SELECT id, title, status, created_at
        FROM tasks 
        ORDER BY created_at DESC LIMIT 10
    `);
        console.log(JSON.stringify(tasks, null, 2));

        console.log('--- Recent Deletions (Task Logs) ---');
        const logs = await query(`
        SELECT id, action, created_at
        FROM task_logs
        WHERE action = 'deleted'
        ORDER BY created_at DESC LIMIT 10
    `);
        console.log(JSON.stringify(logs, null, 2));

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

checkTasks();
