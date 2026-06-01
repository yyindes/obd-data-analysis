const express = require('express');
const { query, queryOne } = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Get dashboard statistics
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const userRole = req.user.role;

    // Document count
    const documents = await queryOne("SELECT COUNT(*) as count FROM documents WHERE is_published = 1");

    // My pending tasks count (Assigned OR Created OR Collaborator)
    const myPendingTasks = await queryOne(
      `SELECT COUNT(*) as count FROM tasks 
       WHERE (assignee_id = $1 OR creator_id = $1 OR EXISTS (SELECT 1 FROM task_collaborations tc WHERE tc.task_id = tasks.id AND tc.collaborator_id = $1)) 
       AND status IN ('pending', 'in_progress', 'todo')`,
      [userId]
    );

    // Overdue tasks count (Assigned OR Collaborator)
    const overdueTasks = await queryOne(
      `SELECT COUNT(*) as count FROM tasks 
       WHERE (assignee_id = $1 OR EXISTS (SELECT 1 FROM task_collaborations tc WHERE tc.task_id = tasks.id AND tc.collaborator_id = $1)) 
       AND status != 'completed' AND due_date < CURRENT_DATE`,
      [userId]
    );

    // Urgent/High priority tasks count (Assigned OR Collaborator)
    const urgentTasks = await queryOne(
      `SELECT COUNT(*) as count FROM tasks 
       WHERE (assignee_id = $1 OR EXISTS (SELECT 1 FROM task_collaborations tc WHERE tc.task_id = tasks.id AND tc.collaborator_id = $1)) 
       AND status != 'completed' AND priority IN ('urgent', 'high')`,
      [userId]
    );

    // Pending approvals count - only for admin
    let pendingApprovalCount = 0;
    if (userRole === 'admin') {
      const pendingApprovals = await queryOne(
        "SELECT COUNT(*) as count FROM workflow_requests WHERE status = 'pending'"
      );
      pendingApprovalCount = pendingApprovals?.count || 0;
    }

    res.json({
      documents: documents?.count || 0,
      my_pending_tasks: myPendingTasks?.count || 0,
      pending_approvals: pendingApprovalCount,
      overdue_tasks: overdueTasks?.count || 0,
      urgent_tasks: urgentTasks?.count || 0
    });
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({ error: 'Failed to get statistics' });
  }
});

// Collaboration Pulse (Real-time activity feed)
router.get('/pulse', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    // Get recent active tasks (as assignee or creator)
    const tasks = await query(`
      SELECT t.id, t.title, t.status, t.priority, t.due_date, 'task' as source, 
             COALESCE(t.progress, 0) as progress
      FROM tasks t
      WHERE (t.assignee_id = $1 OR t.creator_id = $1)
      AND t.status IN ('in_progress', 'pending')
      ORDER BY t.updated_at DESC
      LIMIT 5
    `, [userId]);

    // Get tasks where user is an approved collaborator
    const collabTasks = await query(`
      SELECT t.id, t.title, t.status, t.priority, t.due_date, 'collaboration' as source,
             COALESCE(t.progress, 0) as progress
      FROM tasks t
      INNER JOIN task_collaborations tc ON tc.task_id = t.id
      WHERE tc.collaborator_id = $1 AND tc.status = 'approved'
      AND t.status IN ('in_progress', 'pending')
      ORDER BY t.updated_at DESC
      LIMIT 5
    `, [userId]);

    // Get pending workflows
    const workflows = await query(`
      SELECT w.id, w.title, w.status, w.created_at as due_date, 'workflow' as source,
             50 as progress
      FROM workflow_requests w
      WHERE w.applicant_id = $1 AND w.status = 'pending'
      ORDER BY w.created_at DESC
      LIMIT 5
    `, [userId]);

    // Combine and sort, removing duplicates by id
    const allData = [...tasks, ...collabTasks, ...workflows];
    const uniqueById = [...new Map(allData.map(item => [item.id, item])).values()];
    const pulseData = uniqueById
      .sort((a, b) => new Date(b.due_date || b.created_at) - new Date(a.due_date || a.created_at))
      .slice(0, 10);

    res.json({ data: pulseData });
  } catch (error) {
    console.error('Get pulse error:', error);
    res.status(500).json({ error: 'Failed to get pulse data' });
  }
});

// Get all dashboard data
router.get('/', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const userRole = req.user.role;

    // Pending tasks count
    const pendingTasks = await queryOne(
      "SELECT COUNT(*) as count FROM tasks WHERE assignee_id = $1 AND status != 'completed'",
      [userId]
    );

    // Pending approvals count - only for admin
    let pendingApprovalCount = 0;
    if (userRole === 'admin') {
      const pendingApprovals = await queryOne(
        "SELECT COUNT(*) as count FROM workflow_requests WHERE status = 'pending'"
      );
      pendingApprovalCount = pendingApprovals?.count || 0;
    }

    // My requests count
    const myRequests = await queryOne(
      "SELECT COUNT(*) as count FROM workflow_requests WHERE applicant_id = $1",
      [userId]
    );

    // Unread announcements count
    const unreadAnnouncements = await queryOne(`
      SELECT COUNT(*) as count FROM announcements a
      WHERE a.status = 'published'
      AND (a.expire_at IS NULL OR a.expire_at > NOW())
      AND a.id NOT IN (SELECT announcement_id FROM announcement_reads WHERE user_id = $1)
    `, [userId]);

    // Today's schedules
    const todaySchedules = await query(`
      SELECT s.* FROM schedules s
      LEFT JOIN schedule_participants sp ON s.id = sp.schedule_id
      WHERE (s.creator_id = $1 OR sp.user_id = $2)
      AND s.start_time::date = CURRENT_DATE
      ORDER BY s.start_time ASC
      LIMIT 5
    `, [userId, userId]);

    // Recent tasks
    const recentTasks = await query(`
      SELECT t.*, u.real_name as assignee_name
      FROM tasks t
      LEFT JOIN users u ON t.assignee_id = u.id
      WHERE t.assignee_id = $1 OR t.creator_id = $2
      ORDER BY t.updated_at DESC
      LIMIT 5
    `, [userId, userId]);

    // Recent announcements
    const recentAnnouncements = await query(`
      SELECT a.id, a.title, a.type, a.priority, a.is_top, a.publish_at
      FROM announcements a
      WHERE a.status = 'published'
      ORDER BY a.is_top DESC, a.publish_at DESC
      LIMIT 5
    `);

    // Pending requests list
    const pendingRequestsList = await query(`
      SELECT r.id, r.title, r.status, r.created_at,
             t.name as template_name, t.type as template_type,
             u.real_name as applicant_name
      FROM workflow_requests r
      JOIN workflow_templates t ON r.template_id = t.id
      JOIN users u ON r.applicant_id = u.id
      WHERE r.status = 'pending'
      ORDER BY r.created_at DESC
      LIMIT 5
    `);

    res.json({
      stats: {
        pendingTasks: pendingTasks?.count || 0,
        pendingApprovals: pendingApprovalCount,
        myRequests: myRequests?.count || 0,
        unreadAnnouncements: unreadAnnouncements?.count || 0
      },
      todaySchedules,
      recentTasks,
      recentAnnouncements,
      pendingRequests: pendingRequestsList
    });
  } catch (error) {
    console.error('Get dashboard error:', error);
    res.status(500).json({ error: 'Failed to get dashboard data' });
  }
});

// Get notification center data (top bell icon)
router.get('/notifications', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const userRole = req.user.role;

    // 1. Unread announcements (latest 5)
    const unreadAnnouncements = await query(`
      SELECT a.id, a.title, a.type, a.priority, a.created_at,
             u.real_name as author_name
      FROM announcements a
      LEFT JOIN users u ON a.author_id = u.id
      WHERE a.status = 'published'
      AND (a.expire_at IS NULL OR a.expire_at > NOW())
      AND a.id NOT IN (SELECT announcement_id FROM announcement_reads WHERE user_id = $1)
      ORDER BY a.is_top DESC, a.created_at DESC
      LIMIT 5
    `, [userId]);

    const unreadAnnouncementCount = await queryOne(`
      SELECT COUNT(*) as count FROM announcements a
      WHERE a.status = 'published'
      AND (a.expire_at IS NULL OR a.expire_at > NOW())
      AND a.id NOT IN (SELECT announcement_id FROM announcement_reads WHERE user_id = $1)
    `, [userId]);

    // 2. Pending workflow approvals
    let pendingApprovals = [];
    let pendingApprovalCount = 0;

    if (userRole === 'admin') {
      // Admin can see all pending approvals
      pendingApprovals = await query(`
        SELECT r.id, r.title, r.status, r.created_at,
               t.name as template_name, t.type as template_type,
               u.real_name as applicant_name
        FROM workflow_requests r
        JOIN workflow_templates t ON r.template_id = t.id
        JOIN users u ON r.applicant_id = u.id
        WHERE r.status = 'pending'
        ORDER BY r.created_at DESC
        LIMIT 5
      `);
      const countResult = await queryOne("SELECT COUNT(*) as count FROM workflow_requests WHERE status = 'pending'");
      pendingApprovalCount = countResult?.count || 0;
    } else {
      // Regular users cannot see pending approvals for now
      pendingApprovals = [];
      pendingApprovalCount = 0;
    }

    // 3. Today's schedules
    const todaySchedules = await query(`
      SELECT DISTINCT s.id, s.title, s.start_time, s.end_time, s.type, s.location, s.reminder
      FROM schedules s
      LEFT JOIN schedule_participants sp ON s.id = sp.schedule_id
      WHERE (s.creator_id = $1 OR sp.user_id = $2)
      AND s.start_time::date = CURRENT_DATE
      ORDER BY s.start_time ASC
      LIMIT 5
    `, [userId, userId]);

    const todayScheduleCount = await queryOne(`
      SELECT COUNT(DISTINCT s.id) as count
      FROM schedules s
      LEFT JOIN schedule_participants sp ON s.id = sp.schedule_id
      WHERE (s.creator_id = $1 OR sp.user_id = $2)
      AND s.start_time::date = CURRENT_DATE
    `, [userId, userId]);

    // 4. Pending tasks (incomplete tasks)
    const pendingTasks = await query(`
      SELECT t.id, t.title, t.priority, t.due_date, t.status,
             u.real_name as assignee_name
      FROM tasks t
      LEFT JOIN users u ON t.assignee_id = u.id
      WHERE (t.assignee_id = $1 OR t.creator_id = $2)
      AND t.status NOT IN ('completed', 'cancelled')
      ORDER BY 
        CASE t.priority 
          WHEN 'urgent' THEN 1 
          WHEN 'high' THEN 2 
          WHEN 'normal' THEN 3 
          ELSE 4 
        END,
        CASE WHEN t.due_date IS NULL THEN 1 ELSE 0 END,
        t.due_date ASC
      LIMIT 5
    `, [userId, userId]);

    const pendingTaskCount = await queryOne(`
      SELECT COUNT(*) as count FROM tasks
      WHERE (assignee_id = $1 OR creator_id = $2)
      AND status NOT IN ('completed', 'cancelled')
    `, [userId, userId]);

    // 5. Calculate total unread/pending count
    const totalCount = (unreadAnnouncementCount?.count || 0)
      + pendingApprovalCount
      + (pendingTaskCount?.count || 0);

    res.json({
      totalCount,
      announcements: {
        count: unreadAnnouncementCount?.count || 0,
        items: unreadAnnouncements
      },
      approvals: {
        count: pendingApprovalCount,
        items: pendingApprovals
      },
      schedules: {
        count: todayScheduleCount?.count || 0,
        items: todaySchedules
      },
      tasks: {
        count: pendingTaskCount?.count || 0,
        items: pendingTasks
      }
    });
  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({ error: 'Failed to get notifications' });
  }
});

// ==================== 数据驾驶舱API ====================

// 获取用户驾驶舱访问权限
router.get('/cockpit/access', authenticateToken, async (req, res) => {
  try {
    const user = await queryOne(
      'SELECT id, position, department_id FROM users WHERE id = $1',
      [req.user.id]
    );

    if (!user) return res.status(404).json({ error: 'User not found' });

    const position = user.position || '工作人员';
    const access = {
      position,
      personal: true, // 所有人都能看个人驾驶舱
      department: false,
      supervised: false,
      global: false,
      supervisedDepts: []
    };

    // 部长/副部长/代理部长可以看部门驾驶舱
    if (['部长', '副部长', '代理部长'].includes(position)) {
      access.department = true;
    }

    // 副总经理可以看分管部门
    if (position === '副总经理') {
      access.supervised = true;
      const depts = await query(
        'SELECT d.id, d.name FROM supervisor_departments sd JOIN departments d ON sd.department_id = d.id WHERE sd.user_id = $1',
        [user.id]
      );
      access.supervisedDepts = depts;
    }

    // 总经理/董事长/党支部书记/监事长 可以看全局(分管树)
    const globalRoles = ['总经理', '董事长', '党支部书记', '监事长'];
    // 同时也允许 admin/superadmin
    if (globalRoles.includes(position) || ['admin', 'superadmin'].includes(req.user.role)) {
      access.global = true;
    }

    res.json(access);
  } catch (error) {
    console.error('Get cockpit access error:', error);
    res.status(500).json({ error: 'Failed to get access' });
  }
});

// 个人驾驶舱数据
router.get('/cockpit/personal', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    // 我的任务统计
    const taskStats = await queryOne(`
      SELECT 
        COUNT(*) FILTER (WHERE status = 'completed') as completed,
        COUNT(*) FILTER (WHERE status = 'in_progress') as in_progress,
        COUNT(*) FILTER (WHERE status = 'pending') as pending,
        COUNT(*) as total
      FROM tasks WHERE assignee_id = $1
    `, [userId]);

    // 本月完成任务数
    const monthCompleted = await queryOne(`
      SELECT COUNT(*) as count FROM tasks 
      WHERE assignee_id = $1 AND status = 'completed' 
      AND completed_at >= date_trunc('month', CURRENT_DATE)
    `, [userId]);

    // 我的日程
    const schedules = await query(`
      SELECT s.id, s.title, s.start_time, s.type
      FROM schedules s
      LEFT JOIN schedule_participants sp ON s.id = sp.schedule_id
      WHERE (s.creator_id = $1 OR sp.user_id = $2)
      AND s.start_time >= CURRENT_DATE
      ORDER BY s.start_time LIMIT 5
    `, [userId, userId]);

    // 我的待办审批
    const pendingApprovals = await queryOne(`
      SELECT COUNT(*) as count FROM workflow_requests WHERE applicant_id = $1 AND status = 'pending'
    `, [userId]);

    res.json({
      tasks: {
        completed: parseInt(taskStats?.completed || 0),
        in_progress: parseInt(taskStats?.in_progress || 0),
        pending: parseInt(taskStats?.pending || 0),
        total: parseInt(taskStats?.total || 0),
        monthCompleted: parseInt(monthCompleted?.count || 0)
      },
      schedules,
      pendingApprovals: parseInt(pendingApprovals?.count || 0)
    });
  } catch (error) {
    console.error('Get personal cockpit error:', error);
    res.status(500).json({ error: 'Failed to get personal data' });
  }
});

// 部门驾驶舱数据
router.get('/cockpit/department/:deptId', authenticateToken, async (req, res) => {
  try {
    const user = await queryOne('SELECT department_id, position FROM users WHERE id = $1', [req.user.id]);
    let deptId = req.params.deptId;
    if (!deptId || deptId === 'my' || deptId === 'undefined') {
      deptId = user?.department_id;
    }

    if (!deptId) return res.status(400).json({ error: 'Department not specified' });

    // 权限检查
    const position = user?.position || '工作人员';
    const canAccess = ['部长', '副部长', '代理部长', '副总经理', '总经理', '董事长'].includes(position) || ['admin', 'superadmin'].includes(req.user.role);
    if (!canAccess && deptId !== user?.department_id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // 部门信息
    const dept = await queryOne('SELECT id, name FROM departments WHERE id = $1', [deptId]);

    // 部门成员统计
    const memberCount = await queryOne('SELECT COUNT(*) as count FROM users WHERE department_id = $1', [deptId]);

    // 部门任务统计
    const taskStats = await queryOne(`
        SELECT 
          COUNT(*) FILTER (WHERE t.status = 'completed') as completed,
          COUNT(*) FILTER (WHERE t.status IN ('pending', 'in_progress')) as active,
          COUNT(*) FILTER (WHERE t.status NOT IN ('completed', 'cancelled') AND t.due_date < CURRENT_DATE) as overdue,
          COUNT(*) as total
        FROM tasks t
        JOIN users u ON t.assignee_id = u.id
        WHERE u.department_id = $1
      `, [deptId]);

    // [New] Priority Stats (for DepartmentCommand)
    const priorityStats = await query(`
        SELECT priority, COUNT(*) as count
        FROM tasks t
        JOIN users u ON t.assignee_id = u.id
        WHERE u.department_id = $1 AND t.status != 'completed'
        GROUP BY priority
      `, [deptId]);

    // [New] Project Stats (for DepartmentCommand)
    const projectStats = await query(`
        SELECT p.name, COUNT(pt.id) as count
        FROM project_tasks pt
        JOIN users u ON pt.assignee_id = u.id
        JOIN projects p ON pt.project_id = p.id
        WHERE u.department_id = $1
        GROUP BY p.id, p.name
        ORDER BY count DESC
        LIMIT 5
      `, [deptId]);

    // [New] Recent Completed (for DepartmentCommand)
    const recentCompleted = await query(`
        SELECT t.id, t.title, u.real_name as assignee_name, t.completed_at
        FROM tasks t
        JOIN users u ON t.assignee_id = u.id
        WHERE u.department_id = $1 AND t.status = 'completed'
        ORDER BY t.completed_at DESC
        LIMIT 5
      `, [deptId]);

    // 部门成员负载 (Frontend expects 'employeeLoad')
    // 部门成员负载 (Frontend expects 'employeeLoad')
    // [FIX] Now includes both assigned tasks AND approved collaborative tasks
    const employeeLoad = await query(`
        WITH user_tasks AS (
            -- 1. Direct Assignments
            SELECT t.assignee_id as user_id, t.status, t.due_date
            FROM tasks t
            JOIN users u ON t.assignee_id = u.id
            WHERE u.department_id = $1
            
            UNION ALL
            
            -- 2. Collaborative Tasks (Approved)
            SELECT tc.collaborator_id as user_id, t.status, t.due_date
            FROM task_collaborations tc
            JOIN tasks t ON tc.task_id = t.id
            JOIN users u ON tc.collaborator_id = u.id
            WHERE u.department_id = $1 AND tc.status = 'approved'
        )
        SELECT u.id, u.real_name, 
          COUNT(*) FILTER (WHERE ut.status IN ('pending', 'in_progress')) as active_count,
          COUNT(*) FILTER (WHERE ut.status NOT IN ('completed', 'cancelled') AND ut.due_date < CURRENT_DATE) as overdue_count
        FROM users u
        LEFT JOIN user_tasks ut ON u.id = ut.user_id
        WHERE u.department_id = $1
        GROUP BY u.id, u.real_name
        ORDER BY active_count DESC
        LIMIT 10
      `, [deptId]);

    res.json({
      department: dept,
      stats: {
        total_tasks: parseInt(taskStats?.total || 0),
        active_tasks: parseInt(taskStats?.active || 0),
        completed_tasks: parseInt(taskStats?.completed || 0),
        overdue_tasks: parseInt(taskStats?.overdue || 0),
        member_count: parseInt(memberCount?.count || 0)
      },
      employeeLoad,
      recentCompleted,
      projectStats,
      priorityStats // Send raw priorityStats ({ priority, count }) so frontend can map color
    });

  } catch (error) {
    console.error('Get department cockpit error:', error);
    res.status(500).json({ error: 'Failed to get department data' });
  }
});

// 全局驾驶舱数据 (根据职位动态调整可视范围)
router.get('/cockpit/global', authenticateToken, async (req, res) => {
  try {
    const user = await queryOne('SELECT position, role FROM users WHERE id = $1', [req.user.id]);
    const position = user?.position || '工作人员';
    const role = user?.role || 'user';

    // [FIX] Timeframe Filtering
    const { period } = req.query; // 'week', 'month', 'quarter'
    let startDate;
    const now = new Date();

    if (period === 'week') {
      // Start of current week (Monday)
      const day = now.getDay() || 7; // Get current day number, converting Sun(0) to 7
      startDate = new Date(now);
      startDate.setHours(0, 0, 0, 0);
      startDate.setDate(now.getDate() - day + 1);
    } else if (period === 'month') {
      // Start of current month
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (period === 'quarter') {
      // Start of current quarter
      const quarterMonth = Math.floor(now.getMonth() / 3) * 3;
      startDate = new Date(now.getFullYear(), quarterMonth, 1);
    } else {
      // Default fallback (e.g. Month or None? Let's default to Month if not specified, or ALL if null)
      // Frontend defaults to 'week' now. If missing, let's assume 'month' for safety or no filter?
      // Let's default to 'month' to match previous behavior implicitly if param missing
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    }

    // 1. 定义可视范围 (Scope Root)
    let scopeRootId = null; // null represents verify-all / company-wide
    let scopeName = '全公司';

    if (['admin', 'superadmin'].includes(role) || position === '董事长') {
      scopeRootId = null; // 全局 - 董事长可以看全公司
    } else if (position === '总经理') {
      scopeRootId = 'dept-management';
      scopeName = '经理层';
    } else if (position === '副总经理') {
      scopeRootId = 'dept-management';
      scopeName = '经理层';
    } else if (position.includes('党') || position.includes('书记')) {
      scopeRootId = 'dept-party';
      scopeName = '党支部';
    } else if (position.includes('监事')) {
      scopeRootId = 'dept-supervisory';
      scopeName = '监事会';
    } else {
      return res.status(403).json({ error: 'Access denied' });
    }

    // 2. 获取可视部门列表 (Recursive)
    let allowedDeptIds = [];
    if (scopeRootId) {
      const rows = await query(`
        WITH RECURSIVE dept_tree AS (
            SELECT id FROM departments WHERE id = $1
            UNION ALL
            SELECT d.id FROM departments d
            JOIN dept_tree dt ON d.parent_id = dt.id
        ) SELECT id FROM dept_tree
      `, [scopeRootId]);
      allowedDeptIds = rows.map(r => r.id);
    }

    // 3. 构建 KPI 查询 (Apply Time Filter)

    // Total Tasks = New Tasks Created in Period
    const totalTasksQuery = scopeRootId
      ? `SELECT COUNT(*) as count FROM tasks t JOIN users u ON t.assignee_id = u.id WHERE u.department_id = ANY($1) AND t.created_at >= $2`
      : `SELECT COUNT(*) as count FROM tasks WHERE created_at >= $1`;
    const totalTasksParams = scopeRootId ? [allowedDeptIds, startDate] : [startDate];
    const totalTasks = await queryOne(totalTasksQuery, totalTasksParams);

    // Completed Tasks = Completed in Period
    const completedTasksQuery = scopeRootId
      ? `SELECT COUNT(*) as count FROM tasks t JOIN users u ON t.assignee_id = u.id WHERE t.status = 'completed' AND u.department_id = ANY($1) AND t.completed_at >= $2`
      : `SELECT COUNT(*) as count FROM tasks WHERE status = 'completed' AND completed_at >= $1`;
    const completedTasksParams = scopeRootId ? [allowedDeptIds, startDate] : [startDate];
    const completedTasks = await queryOne(completedTasksQuery, completedTasksParams);

    // Overdue Tasks = Currently Overdue (Point in time, not period relative?)
    // Usually Overdue is a current state. "How many are overdue RIGHT NOW". 
    // Filtering by period doesn't make much sense for "Current Overdue Count".
    // Let's Keep Overdue as Snapshot.
    const overdueTasksQuery = scopeRootId
      ? `SELECT COUNT(*) as count FROM tasks t JOIN users u ON t.assignee_id = u.id WHERE t.status != 'completed' AND t.due_date < CURRENT_DATE AND u.department_id = ANY($1)`
      : `SELECT COUNT(*) as count FROM tasks WHERE status != 'completed' AND due_date < CURRENT_DATE`;
    const overdueTasksParams = scopeRootId ? [allowedDeptIds] : [];
    const overdueTasks = await queryOne(overdueTasksQuery, overdueTasksParams);

    // Total Users (Snapshot)
    const activeUserCount = await queryOne(`SELECT COUNT(*) as count FROM users WHERE status = 'active'`); // Simplify to global for now

    const totalDocs = await queryOne('SELECT COUNT(*) as count FROM documents WHERE is_published = 1 AND created_at >= $1', [startDate]);

    // 4. 部门对比 (Dept Stats) - Filtered by Period
    const deptFilterSQL = scopeRootId
      ? `WHERE d.id = ANY($3) AND d.id != $2`
      : `WHERE d.id NOT IN ('dept-company', 'dept-management', 'dept-board', 'dept-supervisory', 'dept-party', 'dept-union', 'dept-discipline')`;

    // Params:
    // Global: [$1=startDate]
    // Scoped: [$1=startDate, $2=scopeRootId, $3=allowedDeptIds]

    // We need to count tasks created/completed/active in this period for each dept.
    // Active usually means "In Progress or Pending" at any point in this period?
    // Or just Current Active? Let's use "Completed in Period" and "Current Active" (Snapshot).
    // Mixing Snapshot and Period data is common.
    // Let's filter 'completed_count' by period. 'active_count' is snapshot.

    const deptStatsQuery = `
        SELECT d.name, 
          COUNT(t.id) FILTER (WHERE t.status = 'completed' AND t.completed_at >= $1) as completed_count,
          COUNT(t.id) FILTER (WHERE t.status IN ('pending', 'in_progress')) as active_count,
          COALESCE(SUM(EXTRACT(EPOCH FROM (t.updated_at - t.created_at))/3600) FILTER (WHERE t.status = 'completed' AND t.completed_at >= $1), 0) as work_hours
        FROM departments d
        LEFT JOIN users u ON u.department_id = d.id
        LEFT JOIN tasks t ON t.assignee_id = u.id
        ${deptFilterSQL}
        GROUP BY d.id, d.name
        ORDER BY completed_count DESC
        LIMIT 10
    `;

    const deptStatsParams = scopeRootId ? [startDate, scopeRootId, allowedDeptIds] : [startDate];
    const deptStatsRaw = await query(deptStatsQuery, deptStatsParams);

    const deptStats = deptStatsRaw.map(d => ({
      ...d,
      completed_count: parseInt(d.completed_count || 0),
      active_count: parseInt(d.active_count || 0),
      work_hours: parseFloat(parseFloat(d.work_hours || 0).toFixed(1))
    }));

    // 5. 趋势 Trend (Dynamic Date Range)
    // Generate series from startDate to NOW
    const trendQuery = scopeRootId
      ? `WITH dates AS (
            SELECT generate_series($2::date, CURRENT_DATE, '1 day'::interval)::date as d
         ),
         created_stats AS (
            SELECT date_trunc('day', t.created_at)::date as d, COUNT(*) as count
            FROM tasks t JOIN users u ON t.assignee_id = u.id
            WHERE u.department_id = ANY($1) AND t.created_at >= $2
            GROUP BY 1
         ),
         completed_stats AS (
            SELECT date_trunc('day', t.completed_at)::date as d, COUNT(*) as count
            FROM tasks t JOIN users u ON t.assignee_id = u.id
            WHERE t.status = 'completed' AND u.department_id = ANY($1) AND t.completed_at >= $2
            GROUP BY 1
         )
         SELECT to_char(dates.d, 'MM-DD') as date,
                COALESCE(cs.count, 0) as created,
                COALESCE(os.count, 0) as completed
         FROM dates
         LEFT JOIN created_stats cs ON dates.d = cs.d
         LEFT JOIN completed_stats os ON dates.d = os.d
         ORDER BY dates.d`
      : `WITH dates AS (
            SELECT generate_series($1::date, CURRENT_DATE, '1 day'::interval)::date as d
         ),
         created_stats AS (
            SELECT date_trunc('day', created_at)::date as d, COUNT(*) as count
            FROM tasks WHERE created_at >= $1
            GROUP BY 1
         ),
         completed_stats AS (
            SELECT date_trunc('day', completed_at)::date as d, COUNT(*) as count
            FROM tasks WHERE status = 'completed' AND completed_at >= $1
            GROUP BY 1
         )
         SELECT to_char(dates.d, 'MM-DD') as date,
                COALESCE(cs.count, 0) as created,
                COALESCE(os.count, 0) as completed
         FROM dates
         LEFT JOIN created_stats cs ON dates.d = cs.d
         LEFT JOIN completed_stats os ON dates.d = os.d
         ORDER BY dates.d`;

    const trendParams = scopeRootId ? [allowedDeptIds, startDate] : [startDate];
    const trend = await query(trendQuery, trendParams);

    // 6. Project Stats (Snapshot - typically not filtered by short period unless 'Active in Period')
    // Keep snapshot for now
    const projectStatsQuery = scopeRootId
      ? `SELECT p.name, COUNT(pt.id) as count, p.status
           FROM projects p
           LEFT JOIN project_tasks pt ON pt.project_id = p.id
           LEFT JOIN users u ON pt.assignee_id = u.id
           WHERE (u.department_id = ANY($1) OR u.department_id IS NULL)
           GROUP BY p.id, p.name, p.status ORDER BY count DESC LIMIT 5`
      : `SELECT p.name, COUNT(pt.id) as count, p.status
           FROM projects p
           LEFT JOIN project_tasks pt ON pt.project_id = p.id
           GROUP BY p.id, p.name, p.status ORDER BY count DESC LIMIT 5`;
    const projectStatsParams = scopeRootId ? [allowedDeptIds] : [];
    const projectStats = await query(projectStatsQuery, projectStatsParams);

    // 7. Recent Completed (In Period)
    const recentWhere = scopeRootId
      ? `AND u.department_id = ANY($1) AND t.completed_at >= $2`
      : `AND t.completed_at >= $1`;
    const recentParams = scopeRootId ? [allowedDeptIds, startDate] : [startDate];

    const recentCompleted = await query(`
        SELECT t.id, t.title, u.real_name as assignee_name, d.name as dept_name, t.updated_at as completed_at, t.status
        FROM tasks t
        JOIN users u ON t.assignee_id = u.id
        JOIN departments d ON u.department_id = d.id
        WHERE t.status = 'completed' ${recentWhere}
        ORDER BY t.updated_at DESC
        LIMIT 10
    `, recentParams);

    // 8. Finance Stats (Snapshot Year)
    const currentYear = new Date().getFullYear();
    const financeStats = await queryOne(`
          SELECT 
              COALESCE(SUM(total_amount), 0) as total_budget,
              COALESCE(SUM(used_amount), 0) as used_budget
          FROM budgets WHERE year = $1
      `, [currentYear]);

    // 9. Workflow Stats (Period)
    // Filter by created_at in period
    const workflowStats = await queryOne(`
        SELECT 
            COUNT(*) as total_requests,
            SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved_count,
            COALESCE(AVG(EXTRACT(EPOCH FROM (updated_at - created_at))/3600) FILTER (WHERE status = 'approved'), 0) as avg_approval_hours
        FROM workflow_requests
        WHERE created_at >= $1
    `, [startDate]);

    // 10. Talent Stats (Snapshot)
    // Keep snapshot
    const talentStats = await query(`
        SELECT u.real_name, d.name as dept_name,
               COUNT(t.id) FILTER (WHERE t.status IN ('in_progress', 'pending')) as active_tasks,
               COALESCE(SUM(t.work_hours), 0) as total_hours
        FROM users u
        LEFT JOIN tasks t ON t.assignee_id = u.id
        LEFT JOIN departments d ON u.department_id = d.id
        WHERE u.status = 'active'
        GROUP BY u.id, u.real_name, d.name
        ORDER BY active_tasks DESC, total_hours DESC
        LIMIT 5
    `);

    // Calculate KPI
    // Note: total_tasks here is NEWLY CREATED in period. active_user_count is SNAPSHOT.
    const total_tasks_val = parseInt(totalTasks?.count || 0);
    const completed_tasks_val = parseInt(completedTasks?.count || 0);
    // Completion Rate: (Completed in Period) / (Created in Period)? Or (Completed in Period) / (Total Active)?
    // "Completion Rate" usually means of the tasks capable of being completed.
    // Simple metric: Completed / (Completed + Outstanding)?
    // Or just Completed / Created? (Throughput)
    // Let's use Completed / Created for "Period Efficiency". If Created=0, Rate=0.
    const completion_rate = total_tasks_val > 0 ? Math.round((completed_tasks_val / total_tasks_val) * 100) : 0;

    // total_hours: Sum of work_hours calculated in deptStats (which is filtered by period)
    const total_hours = deptStats.reduce((sum, d) => sum + parseFloat(d.work_hours || 0), 0);

    const payload = {
      scope: scopeName,
      kpi: {
        total_users: parseInt(activeUserCount?.count || 0),
        total_tasks: total_tasks_val,
        completed_tasks: completed_tasks_val,
        completion_rate: completion_rate,
        overdue_tasks: parseInt(overdueTasks?.count || 0),
        total_docs: parseInt(totalDocs?.count || 0),
        total_hours: total_hours
      },
      deptStats,
      trend,
      projectStats,
      recentCompleted,
      financeStats,
      workflowStats,
      talentStats
    };

    res.json(payload);

  } catch (error) {
    console.error('Get global cockpit error:', error);
    res.status(500).json({ error: 'Failed to get global data' });
  }
});

module.exports = router;

