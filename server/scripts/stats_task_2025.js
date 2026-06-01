require('dotenv').config({ path: '../.env' });
const { initDatabase, closeDatabase, getDatabase } = require('../db');
const fs = require('fs');

async function getStats() {
    try {
        await initDatabase();
        const pool = getDatabase();

        // 1. 获取所有用户
        const users = await pool.query('SELECT id, username, real_name FROM users');
        let output = '--- Users ---\n';
        users.rows.forEach(u => output += `${u.id} | ${u.username} | ${u.real_name}\n`);

        // 2. 统计每个用户2025年完成的任务
        const res = await pool.query(`
      SELECT 
        u.real_name,
        COUNT(*) as completed_count
      FROM tasks t
      JOIN users u ON t.assignee_id = u.id
      WHERE t.status = 'completed' 
        AND t.completed_at >= '2025-01-01 00:00:00'
        AND t.completed_at <= '2025-12-31 23:59:59'
      GROUP BY u.real_name
    `);

        output += '\n--- 2025 Completed Tasks Stats ---\n';
        if (res.rows.length === 0) {
            output += 'No completed tasks found for 2025.\n';
        } else {
            res.rows.forEach(row => {
                output += `User: ${row.real_name}, Count: ${row.completed_count}\n`;
            });
        }

        fs.writeFileSync('stats_output.txt', output, 'utf8');
        console.log('Done');

    } catch (error) {
        console.error(error);
    } finally {
        await closeDatabase();
    }
}

getStats();
