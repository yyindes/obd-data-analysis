
const { query, queryOne, initDatabase } = require('../db');

async function checkNotifications(userId, userRole) {
    await initDatabase();
    console.log(`Checking notifications for user: ${userId}, role: ${userRole}`);

    try {
        // 1. Unread announcements
        const unreadAnnouncementCount = await queryOne(`
      SELECT COUNT(*) as count FROM announcements a
      WHERE a.status = 'published'
      AND (a.expire_at IS NULL OR a.expire_at > NOW())
      AND a.id NOT IN (SELECT announcement_id FROM announcement_reads WHERE user_id = $1)
    `, [userId]);
        console.log('Unread Announcements:', unreadAnnouncementCount?.count);

        // 2. Pending workflow approvals
        let pendingApprovalCount = 0;
        if (userRole === 'admin') {
            const countResult = await queryOne("SELECT COUNT(*) as count FROM workflow_requests WHERE status = 'pending'");
            pendingApprovalCount = countResult?.count || 0;
        }
        console.log('Pending Approvals:', pendingApprovalCount);

        // 3. Today's schedules
        const todayScheduleCount = await queryOne(`
      SELECT COUNT(DISTINCT s.id) as count
      FROM schedules s
      LEFT JOIN schedule_participants sp ON s.id = sp.schedule_id
      WHERE (s.creator_id = $1 OR sp.user_id = $2)
      AND s.start_time::date = CURRENT_DATE
    `, [userId, userId]);
        console.log('Today Schedules:', todayScheduleCount?.count);

        // 4. Pending tasks
        const pendingTaskCount = await queryOne(`
      SELECT COUNT(*) as count FROM tasks
      WHERE (assignee_id = $1 OR creator_id = $2)
      AND status NOT IN ('completed', 'cancelled')
    `, [userId, userId]);
        console.log('Pending Tasks:', pendingTaskCount?.count);

        const totalCount =
            Number(unreadAnnouncementCount?.count || 0) +
            Number(pendingApprovalCount || 0) +
            Number(todayScheduleCount?.count || 0) +
            Number(pendingTaskCount?.count || 0);

        console.log('TOTAL COUNT:', totalCount);
    } catch (error) {
        console.error('Error:', error);
    }
}

// Run for ALL users
async function runAudit() {
    await initDatabase();
    const users = await query('SELECT id, username, role FROM users');
    console.log(`Auditing ${users.length} users...`);

    for (const user of users) {
        const userId = user.id;
        const userRole = user.role;

        // Unread announcements
        const unreadAnnouncementCount = await queryOne(`
        SELECT COUNT(*) as count FROM announcements a
        WHERE a.status = 'published'
        AND (a.expire_at IS NULL OR a.expire_at > NOW())
        AND a.id NOT IN (SELECT announcement_id FROM announcement_reads WHERE user_id = $1)
    `, [userId]);

        // Pending approvals
        let pendingApprovalCount = 0;
        if (userRole === 'admin') {
            const countResult = await queryOne("SELECT COUNT(*) as count FROM workflow_requests WHERE status = 'pending'");
            pendingApprovalCount = countResult?.count || 0;
        }

        // Today schedules
        const todayScheduleCount = await queryOne(`
        SELECT COUNT(DISTINCT s.id) as count
        FROM schedules s
        LEFT JOIN schedule_participants sp ON s.id = sp.schedule_id
        WHERE (s.creator_id = $1 OR sp.user_id = $2)
        AND s.start_time::date = CURRENT_DATE
    `, [userId, userId]);

        // Pending tasks
        const pendingTaskCount = await queryOne(`
      SELECT COUNT(*) as count FROM tasks
      WHERE (assignee_id = $1 OR creator_id = $2)
      AND status NOT IN ('completed', 'cancelled')
    `, [userId, userId]);

        const totalCount =
            Number(unreadAnnouncementCount?.count || 0) +
            Number(pendingApprovalCount || 0) +
            Number(todayScheduleCount?.count || 0) +
            Number(pendingTaskCount?.count || 0);

        if (totalCount > 5) {
            console.log(`User ${user.username} (${userRole}): Total ${totalCount} (Tasks: ${pendingTaskCount?.count}, Approvals: ${pendingApprovalCount}, Announce: ${unreadAnnouncementCount?.count})`);
        }
    }
    process.exit();
}

runAudit();
