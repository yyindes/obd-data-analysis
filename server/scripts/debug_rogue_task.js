
const path = require('path');
require('dotenv').config({
    path: path.join(__dirname, '..', '..', '.env')
});

const { query, initDatabase } = require('../db');

async function debugTasks() {
    try {
        // console.log('--- Initializing DB ---');
        await initDatabase();

        // console.log('--- Checking tasks table ---');
        const tasks = await query(`
        SELECT id, title, creator_id, created_at, 'tasks' as source 
        FROM tasks 
        WHERE title LIKE '%annual%' 
        ORDER BY created_at DESC LIMIT 5
    `);
        console.log('RESULTS (tasks - annual):', JSON.stringify(tasks, null, 2));

        const projectTasks = await query(`
        SELECT id, name as title, created_by as creator_id, created_at, 'project_tasks' as source 
        FROM project_tasks 
        WHERE name LIKE '%annual%' 
        ORDER BY created_at DESC LIMIT 5
    `);
        console.log('RESULTS (project_tasks - annual):', JSON.stringify(projectTasks, null, 2));

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

debugTasks();
