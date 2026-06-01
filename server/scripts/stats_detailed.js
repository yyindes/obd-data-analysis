require('dotenv').config({ path: '../.env' });
const { initDatabase, closeDatabase, getDatabase } = require('../db');
const fs = require('fs');

async function getStats() {
    try {
        await initDatabase();
        const pool = getDatabase();

        let output = '';

        // 1. 统计所有已完成任务（不限时间）
        const allCompleted = await pool.query(`
      SELECT COUNT(*) as count FROM tasks WHERE status = 'completed'
    `);
        output += `Total Completed Tasks: ${allCompleted.rows[0].count}\n`;

        // 2. 统计进度为100的任务
        const progress100 = await pool.query(`
      SELECT COUNT(*) as count FROM tasks WHERE progress = 100
    `);
        output += `Tasks with 100% Progress: ${progress100.rows[0].count}\n`;

        // 3. 统计状态是completed但没有completed_at的任务
        const weirdTasks = await pool.query(`
      SELECT COUNT(*) as count FROM tasks WHERE status = 'completed' AND completed_at IS NULL
    `);
        output += `Completed but no timestamp: ${weirdTasks.rows[0].count}\n`;

        fs.writeFileSync('stats_output_detailed.txt', output, 'utf8');
        console.log('Done');

    } catch (error) {
        console.error(error);
    } finally {
        await closeDatabase();
    }
}

getStats();
