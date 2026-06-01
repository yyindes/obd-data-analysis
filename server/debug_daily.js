const { query, queryOne, initDatabase } = require('./db');
require('dotenv').config({ path: '../.env' });

async function run() {
    try {
        await initDatabase();
        console.log('Fetching a user...');

        // 获取第一个可用用户
        const user = await queryOne('SELECT id FROM users LIMIT 1');
        if (!user) {
            console.error('No users found in DB');
            process.exit(0);
        }
        const userId = user.id;
        console.log('Testing daily summary for user:', userId);

        console.log('Running Promise.all queries...');
        // 使用修正后的 SQL (assignee_id, creator_id)
        const [overdueRes, pendingRes, todaySchRes, completedRes] = await Promise.all([
            queryOne('SELECT COUNT(*) as count FROM tasks WHERE assignee_id = $1 AND status != \'completed\' AND due_date < CURRENT_DATE', [userId]),
            queryOne('SELECT COUNT(*) as count FROM tasks WHERE assignee_id = $1 AND status = \'in_progress\'', [userId]),
            queryOne('SELECT COUNT(*) as count FROM schedules WHERE creator_id = $1 AND start_time::date = CURRENT_DATE', [userId]),
            queryOne('SELECT COUNT(*) as count FROM tasks WHERE assignee_id = $1 AND status = \'completed\' AND updated_at > CURRENT_DATE - INTERVAL \'7 days\'', [userId])
        ]);

        // Check for nulls
        if (!overdueRes || !pendingRes || !todaySchRes || !completedRes) {
            console.error("Null result in stats queries:", { overdueRes, pendingRes, todaySchRes, completedRes });
        }

        const stats = {
            overdueTasks: parseInt(overdueRes?.count || 0),
            pendingTasks: parseInt(pendingRes?.count || 0),
            todaySchedules: parseInt(todaySchRes?.count || 0),
            weeklyCompleted: parseInt(completedRes?.count || 0)
        };
        console.log('Stats:', stats);

        console.log('Fetching urgent tasks...');
        const urgentTasksRes = await query(
            'SELECT title FROM tasks WHERE assignee_id = $1 AND status != \'completed\' AND priority = \'high\' LIMIT 3',
            [userId]
        );
        console.log('Urgent:', urgentTasksRes.rows);

        console.log('Fetching next schedule...');
        const nextScheduleRes = await queryOne(
            'SELECT title, start_time, location FROM schedules WHERE creator_id = $1 AND start_time > NOW() ORDER BY start_time ASC LIMIT 1',
            [userId]
        );
        console.log('Next Schedule:', nextScheduleRes);

        console.log('SUCCESS');
        process.exit(0);

    } catch (err) {
        console.error('CRASHED:', err);
        process.exit(1);
    }
}

run();
