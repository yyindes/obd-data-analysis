/**
 * Tasks Module - Core CRUD Operations
 * Handles: GET /, GET /:id, POST /, PUT /:id, DELETE /:id, PATCH /:id/status
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../../db');
const { authenticateToken } = require('../../middleware/auth');
const { canManageResource, getAccessibleScope, SCOPE_SELF, SCOPE_DEPARTMENT, SCOPE_ALL } = require('../../services/permissionService');
const { syncParentProgress } = require('./progress');
const eventBus = require('../../services/eventBus');
const projectService = require('../../services/projectService');

let Pinyin;
try {
    Pinyin = require('tiny-pinyin');
} catch (e) {
    console.error('tiny-pinyin not available');
}

// ==================== Task List ====================

// Get task list
router.get('/', authenticateToken, async (req, res) => {
    console.log('[Tasks] GET / called by user:', req.user?.id, 'params:', req.query);
    try {
        const { status, assignee, creator, search, start_date, end_date, department_id, page = 1, limit = 20, include_subtasks } = req.query;
        const offset = (parseInt(page) - 1) * parseInt(limit);

        let whereClause = 'WHERE 1=1';
        const params = [];

        if (!include_subtasks) {
            whereClause += ' AND t.parent_id IS NULL';
        }

        if (status) {
            const statusList = status.split(',');
            if (statusList.length > 1) {
                const placeholders = statusList.map((_, i) => `$${params.length + i + 1}`).join(',');
                whereClause += ` AND t.status IN (${placeholders})`;
                params.push(...statusList);
            } else {
                whereClause += ` AND t.status = $${params.length + 1}`;
                params.push(status);
            }
        }

        if (assignee === 'me') {
            whereClause += ` AND t.assignee_id = $${params.length + 1}`;
            params.push(req.user.id);
        } else if (assignee) {
            whereClause += ` AND t.assignee_id = $${params.length + 1}`;
            params.push(assignee);
        }

        if (creator === 'me') {
            whereClause += ` AND t.creator_id = $${params.length + 1}`;
            params.push(req.user.id);
        }

        if (search) {
            whereClause += ` AND (t.title ILIKE $${params.length + 1} OR t.description ILIKE $${params.length + 2})`;
            params.push(`%${search}%`, `%${search}%`);
        }

        if (start_date) {
            whereClause += ` AND t.created_at >= $${params.length + 1}`;
            params.push(start_date);
        }
        if (end_date) {
            whereClause += ` AND t.created_at <= $${params.length + 1}`;
            params.push(end_date + ' 23:59:59');
        }

        if (department_id) {
            whereClause += ` AND (a.department_id = $${params.length + 1} OR c.department_id = $${params.length + 1})`;
            params.push(department_id);
        }

        // [New] Filter by involved user (Assignee OR Approved Collaborator)
        // This is needed for the Department Dashboard Drill-down
        const { involved_user } = req.query;
        if (involved_user) {
            whereClause += ` AND (
                t.assignee_id = $${params.length + 1}
                OR EXISTS (SELECT 1 FROM task_collaborations tc WHERE tc.task_id = t.id AND tc.collaborator_id = $${params.length + 1} AND tc.status = 'approved')
             )`;
            params.push(involved_user);
        }

        // Get User Scope
        const scope = await getAccessibleScope(req.user.id, 'task');

        // Apply Scope Filters
        if (scope.type === SCOPE_SELF) {
            whereClause += ` AND (
        t.assignee_id = $${params.length + 1} 
        OR t.creator_id = $${params.length + 2}
        OR EXISTS (SELECT 1 FROM task_collaborations tc WHERE tc.task_id = t.id AND tc.collaborator_id = $${params.length + 3} AND tc.status = 'approved')
      )`;
            params.push(req.user.id, req.user.id, req.user.id);
        } else if (scope.type === 'DEPARTMENT') {
            const deptPlaceholders = scope.ids.map((_, i) => `$${params.length + i + 1}`).join(',');
            params.push(...scope.ids);
            whereClause += ` AND (
        a.department_id IN (${deptPlaceholders})
        OR c.department_id IN (${deptPlaceholders})
        OR t.assignee_id = $${params.length + 1}
        OR t.creator_id = $${params.length + 2}
        OR EXISTS (SELECT 1 FROM task_collaborations tc WHERE tc.task_id = t.id AND tc.collaborator_id = $${params.length + 3} AND tc.status = 'approved')
        -- [FIX] Allow Dept Manager to see tasks where their dept members are collaborators
        OR EXISTS (
            SELECT 1 FROM task_collaborations tc 
            JOIN users u ON tc.collaborator_id = u.id 
            WHERE tc.task_id = t.id 
            AND u.department_id IN (${deptPlaceholders}) 
            AND tc.status = 'approved'
        )
      )`;
            params.push(req.user.id, req.user.id, req.user.id);
        }

        // [DEBUG] Log Scope and Query
        console.log('[TaskQuery] Query:', JSON.stringify(req.query));

        let targetInvolvedUser = involved_user || req.query.involvedUser;
        console.log('[TaskQuery] User:', req.user.id);
        console.log('[TaskQuery] InvolvedUser:', targetInvolvedUser);
        console.log('[TaskQuery] Scope:', JSON.stringify(scope));
        console.log('[TaskQuery] Params:', params);
        console.log('[TaskQuery] SQL:', whereClause);

        const countResult = await queryOne(`
      SELECT COUNT(DISTINCT t.id) as total 
      FROM tasks t 
      LEFT JOIN users a ON t.assignee_id = a.id
      LEFT JOIN users c ON t.creator_id = c.id
      ${whereClause}
    `, params);



        const total = countResult?.total || 0;

        const tasks = await query(`
      SELECT t.*,
            a.real_name as assignee_name, a.avatar as assignee_avatar,
            c.real_name as creator_name,
            COALESCE((
                SELECT COUNT(*) FROM tasks st WHERE st.parent_id = t.id
            ), 0) as subtask_count
      FROM tasks t
      LEFT JOIN users a ON t.assignee_id = a.id
      LEFT JOIN users c ON t.creator_id = c.id
      ${whereClause}
      ORDER BY t.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
`, [...params, parseInt(limit), offset]);

        res.json({
            data: tasks,
            pagination: { page: parseInt(page), limit: parseInt(limit), total, totalPages: Math.ceil(total / parseInt(limit)) }
        });
    } catch (error) {
        console.error('Get tasks error:', error.message, error.stack);
        res.status(500).json({ error: 'Failed to get task list', details: error.message });
    }
});

// Get unified task list (Tasks + Project Tasks)
router.get('/unified', authenticateToken, async (req, res) => {
    try {
        const { status, search, scope = 'all', department_id, page = 1, limit = 20 } = req.query;
        const offset = (parseInt(page) - 1) * parseInt(limit);
        const userId = req.user.id;
        const params = [userId];

        let whereTask = '';
        let whereProj = '';

        if (scope === 'assigned') {
            whereTask = 't.assignee_id = $1';
            whereProj = 'pt.assignee_id = $1';
        } else if (scope === 'created') {
            whereTask = 't.creator_id = $1';
            whereProj = 'pt.created_by = $1';
        } else {
            // Default 'all': assigned OR created OR collaborated
            whereTask = "(t.assignee_id = $1 OR t.creator_id = $1 OR EXISTS (SELECT 1 FROM task_collaborations tc WHERE tc.task_id = t.id AND tc.collaborator_id = $1 AND tc.status = 'approved'))";
            whereProj = '(pt.assignee_id = $1 OR pt.created_by = $1)';
        }

        // Specific assignee filter (overrides scope if provided)
        const { assignee_id } = req.query;
        if (assignee_id) {
            params.push(assignee_id);
            const idx = params.length;
            whereTask = `t.assignee_id = $${idx} `;
            whereProj = `pt.assignee_id = $${idx} `;
        }

        if (status) {
            const statusList = status.split(',');
            const placeholders = statusList.map((_, i) => `$${params.length + i + 1} `).join(',');
            params.push(...statusList);
            whereTask += ` AND t.status IN(${placeholders})`;
            whereProj += ` AND pt.status IN(${placeholders})`;
        }

        if (search) {
            params.push(`% ${search}% `);
            const idx = params.length;
            whereTask += ` AND(t.title ILIKE $${idx})`;
            whereProj += ` AND(pt.name ILIKE $${idx})`;
        }

        const sql = `
      WITH unified_tasks AS(
    SELECT 
          t.id, t.title, t.description, t.status, t.priority, t.due_date, t.created_at,
    'task' as source, NULL as project_name, NULL as project_id, t.assignee_id,
    COALESCE(t.progress, 0) as progress,
    u.real_name as assignee_name,
    (SELECT COUNT(1) > 0 FROM task_collaborations tc WHERE tc.task_id = t.id AND tc.collaborator_id = $1) as is_collaborator
        FROM tasks t
        LEFT JOIN users u ON t.assignee_id = u.id
        WHERE ${whereTask}
        UNION ALL
SELECT
pt.id, pt.name as title, pt.description, pt.status, pt.priority, pt.end_date as due_date, pt.created_at,
    'project' as source, p.name as project_name, pt.project_id, pt.assignee_id,
    0 as progress,
    u.real_name as assignee_name,
    false as is_collaborator
        FROM project_tasks pt
        JOIN projects p ON pt.project_id = p.id
        LEFT JOIN users u ON pt.assignee_id = u.id
        WHERE ${whereProj}
      )
SELECT *, count(*) OVER() as full_count 
      FROM unified_tasks
      ORDER BY 
        CASE priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END,
    due_date ASC NULLS LAST
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
`;

        const result = await query(sql, [...params, parseInt(limit), offset]);
        const total = result.length > 0 ? parseInt(result[0].full_count) : 0;

        res.json({
            data: result.map(row => {
                const { full_count, ...taskData } = row;
                return taskData;
            }),
            pagination: { page: parseInt(page), limit: parseInt(limit), total, totalPages: Math.ceil(total / parseInt(limit)) }
        });
    } catch (error) {
        console.error('Unified tasks error:', error);
        res.status(500).json({ error: 'Failed to get unified tasks' });
    }
});


// ==================== Executive Supervision ====================

// Get tasks I assigned/created (督办中心 - 我下发的任务)
router.get('/my-assigned', authenticateToken, async (req, res) => {
    try {
        const { status, page = 1, limit = 20 } = req.query;
        const offset = (parseInt(page) - 1) * parseInt(limit);
        const userId = req.user.id;

        let whereClause = 'WHERE t.creator_id = $1 AND t.assignee_id != $1';
        const params = [userId];

        if (status) {
            const statusList = status.split(',');
            const placeholders = statusList.map((_, i) => `$${params.length + i + 1} `).join(',');
            params.push(...statusList);
            whereClause += ` AND t.status IN(${placeholders})`;
        }

        // Count total
        const countResult = await queryOne(`
            SELECT COUNT(*) as total FROM tasks t ${whereClause}
`, params);

        // Get tasks with details
        const tasks = await query(`
            SELECT t.*,
    a.real_name as assignee_name, a.avatar as assignee_avatar,
    d.name as assignee_dept_name,
    CASE 
                       WHEN t.status = 'completed' THEN 'completed'
                       WHEN t.due_date < CURRENT_DATE AND t.status NOT IN('completed', 'cancelled') THEN 'overdue'
                       WHEN t.due_date = CURRENT_DATE THEN 'due_today'
                       ELSE 'normal'
END as urgency
            FROM tasks t
            LEFT JOIN users a ON t.assignee_id = a.id
            LEFT JOIN departments d ON a.department_id = d.id
            ${whereClause}
            ORDER BY 
                CASE WHEN t.due_date < CURRENT_DATE AND t.status NOT IN('completed', 'cancelled') THEN 0 ELSE 1 END,
    t.due_date ASC NULLS LAST,
        t.created_at DESC
            LIMIT $${params.length + 1} OFFSET $${params.length + 2}
`, [...params, parseInt(limit), offset]);

        res.json({
            data: tasks,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: parseInt(countResult?.total || 0),
                totalPages: Math.ceil((countResult?.total || 0) / parseInt(limit))
            }
        });
    } catch (error) {
        console.error('Get my-assigned tasks error:', error);
        res.status(500).json({ error: 'Failed to get assigned tasks' });
    }
});

// Get supervision overview (督办中心统计)
router.get('/supervision', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;

        // Get aggregated stats for tasks I created
        const stats = await queryOne(`
SELECT
COUNT(*) FILTER(WHERE assignee_id != $1) as total_assigned,
    COUNT(*) FILTER(WHERE assignee_id != $1 AND status IN('todo', 'pending', 'in_progress')) as in_progress,
        COUNT(*) FILTER(WHERE assignee_id != $1 AND status = 'completed') as completed,
            COUNT(*) FILTER(WHERE assignee_id != $1 AND due_date < CURRENT_DATE AND status NOT IN('completed', 'cancelled')) as overdue,
                COUNT(*) FILTER(WHERE assignee_id != $1 AND status IN('todo', 'pending') AND created_at < NOW() - INTERVAL '7 days') as stalled
            FROM tasks
            WHERE creator_id = $1
    `, [userId]);

        // Get department breakdown
        const deptStats = await query(`
SELECT
d.id as dept_id, d.name as dept_name,
    COUNT(*) as total,
    COUNT(*) FILTER(WHERE t.status = 'completed') as completed,
        COUNT(*) FILTER(WHERE t.due_date < CURRENT_DATE AND t.status NOT IN('completed', 'cancelled')) as overdue
            FROM tasks t
            JOIN users a ON t.assignee_id = a.id
            JOIN departments d ON a.department_id = d.id
            WHERE t.creator_id = $1 AND t.assignee_id != $1
            GROUP BY d.id, d.name
            ORDER BY total DESC
            LIMIT 10
    `, [userId]);

        // Get urgent items needing attention (overdue or stalled)
        const urgentTasks = await query(`
            SELECT t.id, t.title, t.status, t.due_date, t.progress,
    a.real_name as assignee_name,
    d.name as dept_name,
    CASE 
                       WHEN t.due_date < CURRENT_DATE THEN 'overdue'
                       WHEN t.status IN('todo', 'pending') AND t.created_at < NOW() - INTERVAL '7 days' THEN 'stalled'
                       ELSE 'normal'
END as reason
            FROM tasks t
            LEFT JOIN users a ON t.assignee_id = a.id
            LEFT JOIN departments d ON a.department_id = d.id
            WHERE t.creator_id = $1 AND t.assignee_id != $1
AND(
    (t.due_date < CURRENT_DATE AND t.status NOT IN('completed', 'cancelled'))
OR(t.status IN('todo', 'pending') AND t.created_at < NOW() - INTERVAL '7 days')
              )
            ORDER BY t.due_date ASC NULLS LAST
            LIMIT 10
    `, [userId]);

        res.json({
            stats: {
                total_assigned: parseInt(stats?.total_assigned || 0),
                in_progress: parseInt(stats?.in_progress || 0),
                completed: parseInt(stats?.completed || 0),
                overdue: parseInt(stats?.overdue || 0),
                stalled: parseInt(stats?.stalled || 0),
                completion_rate: stats?.total_assigned > 0
                    ? Math.round((stats?.completed / stats?.total_assigned) * 100)
                    : 0
            },
            deptStats,
            urgentTasks
        });
    } catch (error) {
        console.error('Get supervision stats error:', error);
        res.status(500).json({ error: 'Failed to get supervision stats' });
    }
});

// Urge a task (一键催办)
router.post('/:id/urge', authenticateToken, async (req, res) => {
    try {
        const taskId = req.params.id;
        const userId = req.user.id;

        // Get task info
        const task = await queryOne(`
            SELECT t.id, t.title, t.assignee_id, t.creator_id, t.due_date,
    c.real_name as creator_name
            FROM tasks t
            LEFT JOIN users c ON t.creator_id = c.id
            WHERE t.id = $1
    `, [taskId]);

        if (!task) {
            return res.status(404).json({ error: 'Task not found' });
        }

        // Only creator can urge
        if (task.creator_id !== userId) {
            return res.status(403).json({ error: 'Only task creator can urge' });
        }

        // Don't urge self-assigned tasks
        if (task.assignee_id === userId) {
            return res.status(400).json({ error: 'Cannot urge self-assigned tasks' });
        }

        // Create urge notification for assignee
        await query(`
            INSERT INTO notifications(id, user_id, type, title, content, data, created_at)
VALUES($1, $2, 'task_urge', $3, $4, $5, NOW())
        `, [
            uuidv4(),
            task.assignee_id,
            `任务催办: ${task.title} `,
            `${task.creator_name || '上级'} 催促您尽快完成任务「${task.title}」${task.due_date ? '，截止日期: ' + new Date(task.due_date).toLocaleDateString('zh-CN') : ''} `,
            JSON.stringify({ task_id: taskId, type: 'urge' })
        ]);

        // Log the urge action
        await query(`
            INSERT INTO task_logs(id, task_id, user_id, action, details, created_at)
VALUES($1, $2, $3, 'urge', $4, NOW())
    `, [
            uuidv4(),
            taskId,
            userId,
            JSON.stringify({ message: 'Task urged' })
        ]);

        res.json({ success: true, message: 'Urge notification sent' });
    } catch (error) {
        console.error('Urge task error:', error);
        res.status(500).json({ error: 'Failed to urge task' });
    }
});

/**
 * Batch operations on tasks
 * POST /api/tasks/batch
 * Body: { ids: [], action: 'update_status'|'assign'|'delete', data: {} }
 */
router.post('/batch', authenticateToken, async (req, res) => {
    try {
        const { ids, action, data } = req.body;

        if (!ids || !Array.isArray(ids) || ids.length === 0) {
            return res.status(400).json({ error: '请选择至少一个任务' });
        }

        if (!action) {
            return res.status(400).json({ error: '请指定操作类型' });
        }

        const results = { success: [], failed: [] };
        const userId = req.user.id;

        for (const taskId of ids) {
            try {
                // Get task to check permissions
                const task = await queryOne('SELECT * FROM tasks WHERE id = $1', [taskId]);
                if (!task) {
                    results.failed.push({ id: taskId, error: '任务不存在' });
                    continue;
                }

                // Check permissions: creator or assignee or admin
                const canModify = task.creator_id === userId ||
                    task.assignee_id === userId ||
                    req.user.role === 'admin';

                if (!canModify) {
                    results.failed.push({ id: taskId, error: '无权操作此任务' });
                    continue;
                }

                switch (action) {
                    case 'update_status':
                        if (!data?.status) {
                            results.failed.push({ id: taskId, error: '缺少状态参数' });
                            continue;
                        }
                        await query('UPDATE tasks SET status = $1, updated_at = NOW() WHERE id = $2', [data.status, taskId]);

                        // Log the change
                        await query(`
                            INSERT INTO task_logs(id, task_id, user_id, action, details, created_at)
VALUES($1, $2, $3, 'status_change', $4, NOW())
    `, [uuidv4(), taskId, userId, JSON.stringify({ new_status: data.status, batch: true })]);

                        results.success.push({ id: taskId, action: 'status_updated' });
                        break;

                    case 'assign':
                        if (!data?.assignee_id) {
                            results.failed.push({ id: taskId, error: '缺少负责人参数' });
                            continue;
                        }
                        await query('UPDATE tasks SET assignee_id = $1, updated_at = NOW() WHERE id = $2', [data.assignee_id, taskId]);

                        // Notify new assignee
                        await query(`
                            INSERT INTO notifications(id, user_id, type, title, content, data, created_at)
VALUES($1, $2, 'task_assigned', $3, $4, $5, NOW())
                        `, [
                            uuidv4(),
                            data.assignee_id,
                            `任务分配: ${task.title} `,
                            `${req.user.real_name || '管理员'} 将任务「${task.title}」分配给您`,
                            JSON.stringify({ task_id: taskId })
                        ]);

                        results.success.push({ id: taskId, action: 'assigned' });
                        break;

                    case 'delete':
                        // Only allow deletion of non-completed tasks by creator or admin
                        if (task.status === 'completed' && req.user.role !== 'admin') {
                            results.failed.push({ id: taskId, error: '无法删除已完成的任务' });
                            continue;
                        }
                        await query('DELETE FROM tasks WHERE id = $1', [taskId]);
                        results.success.push({ id: taskId, action: 'deleted' });
                        break;

                    case 'set_priority':
                        if (!data?.priority) {
                            results.failed.push({ id: taskId, error: '缺少优先级参数' });
                            continue;
                        }
                        await query('UPDATE tasks SET priority = $1, updated_at = NOW() WHERE id = $2', [data.priority, taskId]);
                        results.success.push({ id: taskId, action: 'priority_updated' });
                        break;

                    default:
                        results.failed.push({ id: taskId, error: '未知操作类型' });
                }
            } catch (err) {
                results.failed.push({ id: taskId, error: err.message });
            }
        }

        res.json({
            message: `成功处理 ${results.success.length} 个任务，失败 ${results.failed.length} 个`,
            results
        });
    } catch (error) {
        console.error('Batch operation error:', error);
        res.status(500).json({ error: '批量操作失败' });
    }
});


// ==================== Task CRUD ====================

// Get single task
router.get('/:id', authenticateToken, async (req, res) => {
    try {
        const task = await queryOne(`
      SELECT t.*,
    a.real_name as assignee_name, a.department_id as assignee_dept_id,
    c.real_name as creator_name, c.department_id as creator_dept_id,
    acc.real_name as acceptor_name
      FROM tasks t
      LEFT JOIN users a ON t.assignee_id = a.id
      LEFT JOIN users c ON t.creator_id = c.id
      LEFT JOIN users acc ON t.acceptor_id = acc.id
      WHERE t.id = $1
    `, [req.params.id]);

        if (!task) {
            // Check if it's a project task
            const projectTask = await queryOne(`
        SELECT pt.*, pt.name as title,
    u.real_name as assignee_name,
    p.name as project_name,
    'project' as source
        FROM project_tasks pt
        LEFT JOIN users u ON pt.assignee_id = u.id
        LEFT JOIN projects p ON pt.project_id = p.id
        WHERE pt.id = $1
    `, [req.params.id]);

            if (projectTask) {
                projectTask.isProjectTask = true;
                projectTask.source = 'project';
                return res.json(projectTask);
            }

            return res.status(404).json({ error: 'Task not found' });
        }

        // Security Guard: Strict Permission Check
        const userId = req.user.id;
        const isAdmin = req.user.role === 'admin' || req.user.role === 'superadmin';
        const isParticipant = (task.creator_id === userId) || (task.assignee_id === userId);

        if (!isAdmin && !isParticipant) {
            const canManageAssignee = await canManageResource(userId, task.assignee_dept_id, task.assignee_id);
            const canManageCreator = await canManageResource(userId, task.creator_dept_id, task.creator_id);

            if (!canManageAssignee && !canManageCreator) {
                const collaborator = await queryOne(`
          SELECT 1 FROM task_collaborations 
          WHERE task_id = $1 AND collaborator_id = $2 AND status = 'approved'
    `, [req.params.id, userId]);

                if (!collaborator) {
                    return res.status(403).json({ error: '您无权查看此任务（如果您是协作者，请等待审批通过）' });
                }
            }
        }

        // Get subtasks
        const subtasks = await query(`
      SELECT t.*, a.real_name as assignee_name
      FROM tasks t
      LEFT JOIN users a ON t.assignee_id = a.id
      WHERE t.parent_id = $1
      ORDER BY t.created_at ASC
    `, [req.params.id]);

        task.subtasks = subtasks;
        res.json(task);
    } catch (error) {
        res.status(500).json({ error: 'Failed to get task detail' });
    }
});

// Create task
router.post('/', authenticateToken, async (req, res) => {
    try {
        const { title, description, assignee_id, priority, due_date, parent_id, collaborator_ids, estimated_hours } = req.body;

        // Permission check
        const creator = await queryOne('SELECT id, role, position, department_id FROM users WHERE id = $1', [req.user.id]);
        const isDeptManager = await queryOne('SELECT id FROM departments WHERE manager_id = $1', [req.user.id]);
        const isExecutive = ['董事长', '总经理', '副总经理'].includes(creator.position);
        const isAdmin = creator.role === 'admin' || creator.role === 'superadmin';
        const hasGlobalAccess = isAdmin || isExecutive;

        if (!hasGlobalAccess && !isDeptManager) {
            if (assignee_id && assignee_id !== req.user.id) {
                return res.status(403).json({ error: '权限不足：普通员工只能创建分配给自己的任务' });
            }
        }

        if (isDeptManager && assignee_id && assignee_id !== req.user.id && !hasGlobalAccess) {
            const assignee = await queryOne('SELECT department_id FROM users WHERE id = $1', [assignee_id]);
            if (assignee && assignee.department_id !== creator.department_id) {
                return res.status(403).json({ error: '权限不足：部门主管只能将任务分配给本部门成员' });
            }
        }

        if (!title) {
            return res.status(400).json({ error: 'Task title cannot be empty' });
        }

        const taskId = uuidv4();
        const insertRes = await queryOne(`
      INSERT INTO tasks(id, title, description, assignee_id, creator_id, priority, due_date, parent_id, estimated_hours, start_date)
VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING seq_num
    `, [taskId, title, description || '', assignee_id || null, req.user.id, priority || 'medium', due_date || null, parent_id || null, estimated_hours || 0, req.body.start_date || new Date()]);

        // Generate task code
        try {
            const userInfo = await queryOne(`
        SELECT u.real_name, u.username, d.name as dept_name 
        FROM users u 
        LEFT JOIN departments d ON u.department_id = d.id 
        WHERE u.id = $1
    `, [req.user.id]);

            const deptName = userInfo?.dept_name || '综合';
            const userName = userInfo?.real_name || userInfo?.username || '用户';

            const getInitials = (str) => {
                if (!str) return 'X';
                if (Pinyin && Pinyin.isSupported && Pinyin.isSupported(str[0])) {
                    return Pinyin.convertToPinyin(str, ' ', true).split(' ').map(c => c[0]).join('');
                }
                return str.replace(/[^a-zA-Z0-9]/g, '').substr(0, 10);
            };

            const deptPinyin = getInitials(deptName).toUpperCase();
            const userPinyin = getInitials(userName).toUpperCase();
            const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
            const seqStr = String(insertRes?.seq_num || 0).padStart(4, '0');

            const taskCode = `CDVEPT - ${deptPinyin} -${userPinyin} -${dateStr} -${seqStr} `;
            await run('UPDATE tasks SET task_code = $1 WHERE id = $2', [taskCode, taskId]);
        } catch (e) {
            console.error('Task code generation failed:', e);
            await run('UPDATE tasks SET task_code = $1 WHERE id = $2', [`TASK - ${taskId.slice(0, 8)} `, taskId]);
        }

        // Add collaborators
        if (collaborator_ids && Array.isArray(collaborator_ids) && collaborator_ids.length > 0) {
            for (const collabId of collaborator_ids) {
                const collabRecordId = uuidv4();
                await run(`
          INSERT INTO task_collaborations(id, task_id, collaborator_id, status, created_by, created_at)
VALUES($1, $2, $3, 'approved', $4, CURRENT_TIMESTAMP)
    `, [collabRecordId, taskId, collabId, req.user.id]);
            }
        }

        // Send notification
        if (assignee_id && assignee_id !== req.user.id) {
            const creatorName = req.user.real_name || req.user.username || '某用户';
            await run(`
        INSERT INTO notifications(id, user_id, type, title, content, data, created_at)
VALUES($1, $2, 'task_assigned', $3, $4, $5, CURRENT_TIMESTAMP)
      `, [
                uuidv4(),
                assignee_id,
                '📋 新任务分配',
                `${creatorName} 给您分配了任务: ${title} `,
                JSON.stringify({ task_id: taskId, task_title: title, link: `/ tasks / ${taskId} ` })
            ]);
        }

        const task = await queryOne(`
      SELECT t.*, a.real_name as assignee_name, c.real_name as creator_name
      FROM tasks t
      LEFT JOIN users a ON t.assignee_id = a.id
      LEFT JOIN users c ON t.creator_id = c.id
      WHERE t.id = $1
    `, [taskId]);

        // Emit Event (includes priority for differentiated approval)
        eventBus.publish('TASK_CREATED', {
            taskId,
            title: task.title,
            description: task.description,
            estimatedHours: task.estimated_hours,
            priority: task.priority,
            userId: req.user.id,
            isProjectTask: false
        });

        res.status(201).json(task);
    } catch (error) {
        console.error('Create task error:', error);
        res.status(500).json({ error: 'Failed to create task' });
    }
});

// Update task status (PATCH)
router.patch('/:id/status', authenticateToken, async (req, res) => {
    try {
        const { status } = req.body;
        const taskId = req.params.id;

        if (!['pending', 'in_progress', 'completed', 'cancelled', 'in_review'].includes(status)) {
            return res.status(400).json({ error: 'Invalid status' });
        }

        const existing = await queryOne('SELECT * FROM tasks WHERE id = $1', [taskId]);
        if (!existing) {
            // Check if it's a project task
            const projectTask = await queryOne('SELECT * FROM project_tasks WHERE id = $1', [taskId]);

            if (projectTask) {
                console.log(`[Tasks] Updating project task ${taskId} status to ${status} `);
                await run('UPDATE project_tasks SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [status, taskId]);
                await run(`
          INSERT INTO project_activities(id, project_id, user_id, action, target_type, target_id, details)
VALUES($1, $2, $3, 'task_status_change', 'task', $4, $5)
    `, [uuidv4(), projectTask.project_id, req.user.id, taskId, JSON.stringify({ from: projectTask.status, to: status })]);

                const newProgress = await projectService.updateProjectProgress(projectTask.project_id);

                eventBus.publish('TASK_UPDATED', {
                    taskId,
                    oldStatus: projectTask.status,
                    newStatus: status,
                    userId: req.user.id,
                    isProjectTask: true,
                    projectId: projectTask.project_id
                });

                return res.json({ success: true, message: 'Project task updated', isProjectTask: true, newProgress });
            }

            return res.status(404).json({ error: 'Task not found' });
        }

        if (status === 'completed') {
            // [Fusion] Check if approval is required (Assignee != Creator)
            // Re-fetch task to be sure of current state
            const currentTask = existing; // existing is fetched above
            // Logic: If assignee exists, is not creator, and user is assignee (or user is completing tasks assigned to someone else? usually user completes own task)

            // Allow Creator/Admin to bypass
            const isCreator = currentTask.creator_id === req.user.id;
            const isAdmin = ['admin', 'super_admin'].includes(req.user.role);

            if (!isCreator && !isAdmin) {
                // Trigger Workflow
                console.log(`[Tasks] Intercepting completion for Task ${taskId} - Starting Acceptance Workflow`);

                // 1. Create Workflow
                const wfId = await workflowService.createTaskAcceptanceWorkflow(currentTask, req.user);

                if (wfId) {
                    // 2. Set Status to 'in_review'
                    await run('UPDATE tasks SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', ['in_review', taskId]);

                    eventBus.publish('TASK_UPDATED', {
                        taskId,
                        oldStatus: currentTask.status,
                        newStatus: 'in_review',
                        userId: req.user.id,
                        isProjectTask: false
                    });

                    return res.json({
                        success: true,
                        message: '任务已提交验收，等待创建人审批',
                        status: 'in_review', // Frontend should update UI
                        workflow_id: wfId
                    });
                }
            }

            await run('UPDATE tasks SET status = $1, completed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [status, taskId]);
        } else {
            // If moving out of completed, reset completed_at
            if (status !== 'completed' && status !== 'in_review') {
                await run('UPDATE tasks SET status = $1, completed_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [status, taskId]);
            } else {
                // simple update
                await run('UPDATE tasks SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [status, taskId]);
            }
        }

        eventBus.publish('TASK_UPDATED', {
            taskId,
            oldStatus: existing.status,
            newStatus: status,
            userId: req.user.id,
            isProjectTask: false
        });

        res.json({ success: true, status });
    } catch (error) {
        console.error('Update status error:', error);
        res.status(500).json({ error: 'Failed to update status' });
    }
});

// Update task (PUT)
router.put('/:id', authenticateToken, async (req, res) => {
    try {
        const { title, description, assignee_id, priority, due_date, start_date, status, estimated_hours } = req.body;
        const taskId = req.params.id;

        const existing = await queryOne('SELECT * FROM tasks WHERE id = $1', [taskId]);
        if (!existing) {
            return res.status(404).json({ error: 'Task not found' });
        }

        // Permission check
        const isAdmin = req.user.role === 'admin' || req.user.role === 'superadmin';
        const isCreator = existing.creator_id === req.user.id;
        const isAssignee = existing.assignee_id === req.user.id;

        if (!isAdmin && !isCreator && !isAssignee) {
            return res.status(403).json({ error: '无权编辑此任务' });
        }

        const updates = [];
        const params = [];

        if (title !== undefined) {
            params.push(title);
            updates.push(`title = $${params.length} `);
        }
        if (description !== undefined) {
            params.push(description);
            updates.push(`description = $${params.length} `);
        }
        if (assignee_id !== undefined) {
            params.push(assignee_id);
            updates.push(`assignee_id = $${params.length} `);
        }
        if (priority !== undefined) {
            params.push(priority);
            updates.push(`priority = $${params.length} `);
        }
        if (due_date !== undefined) {
            params.push(due_date);
            updates.push(`due_date = $${params.length} `);
        }
        if (start_date !== undefined) {
            params.push(start_date);
            updates.push(`start_date = $${params.length} `);
        }
        if (status !== undefined) {
            params.push(status);
            updates.push(`status = $${params.length} `);
        }
        if (estimated_hours !== undefined) {
            params.push(estimated_hours);
            updates.push(`estimated_hours = $${params.length} `);
        }

        if (updates.length === 0) {
            return res.json({ success: true, message: 'No changes' });
        }

        updates.push('updated_at = CURRENT_TIMESTAMP');
        params.push(taskId);

        await run(`UPDATE tasks SET ${updates.join(', ')} WHERE id = $${params.length} `, params);

        const task = await queryOne(`
      SELECT t.*, a.real_name as assignee_name, c.real_name as creator_name
      FROM tasks t
      LEFT JOIN users a ON t.assignee_id = a.id
      LEFT JOIN users c ON t.creator_id = c.id
      WHERE t.id = $1
    `, [taskId]);

        res.json(task);
    } catch (error) {
        console.error('Update task error:', error);
        res.status(500).json({ error: 'Failed to update task' });
    }
});

// Delete task
router.delete('/:id', authenticateToken, async (req, res) => {
    try {
        const taskId = req.params.id;
        const task = await queryOne('SELECT * FROM tasks WHERE id = $1', [taskId]);

        if (!task) {
            return res.status(404).json({ error: 'Task not found' });
        }

        const isAdmin = req.user.role === 'admin' || req.user.role === 'superadmin';
        if (!isAdmin && task.creator_id !== req.user.id) {
            return res.status(403).json({ error: '只有任务创建者或管理员可以删除任务' });
        }

        // Clean up related data
        await run('DELETE FROM task_comments WHERE task_id = $1', [taskId]);
        await run('DELETE FROM task_logs WHERE task_id = $1', [taskId]);
        await run('DELETE FROM task_attachments WHERE task_id = $1', [taskId]);
        await run('DELETE FROM task_collaborations WHERE task_id = $1', [taskId]);
        await run('DELETE FROM task_progress_nodes WHERE task_id = $1', [taskId]);
        await run('DELETE FROM task_tags WHERE task_id = $1', [taskId]);
        await run('DELETE FROM tasks WHERE parent_id = $1', [taskId]);
        await run('DELETE FROM tasks WHERE id = $1', [taskId]);

        // Sync parent progress if it was a subtask
        if (task.parent_id) {
            await syncParentProgress(task.parent_id);
        }

        res.json({ message: 'Task deleted' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete task' });
    }
});

// Batch delete tasks
router.post('/batch-delete', authenticateToken, async (req, res) => {
    try {
        const { ids } = req.body;
        if (!Array.isArray(ids) || ids.length === 0) {
            return res.status(400).json({ error: 'No tasks selected' });
        }

        const placeholders = ids.map((_, i) => `$${i + 1} `).join(',');

        // Clean up related data
        await run(`DELETE FROM task_comments WHERE task_id IN(${placeholders})`, ids);
        await run(`DELETE FROM task_logs WHERE task_id IN(${placeholders})`, ids);
        await run(`DELETE FROM task_attachments WHERE task_id IN(${placeholders})`, ids);
        await run(`DELETE FROM task_collaborations WHERE task_id IN(${placeholders})`, ids);
        await run(`DELETE FROM task_progress_nodes WHERE task_id IN(${placeholders})`, ids);
        await run(`DELETE FROM task_tags WHERE task_id IN(${placeholders})`, ids);
        await run(`DELETE FROM tasks WHERE parent_id IN(${placeholders})`, ids);
        await run(`DELETE FROM tasks WHERE id IN(${placeholders})`, ids);

        // Batch sync: find all affected parents and sync them
        // This is a bit more complex but necessary for consistency
        try {
            const parents = await query(`SELECT DISTINCT parent_id FROM tasks WHERE id IN(${placeholders}) AND parent_id IS NOT NULL`, ids);
            for (const p of parents) {
                await syncParentProgress(p.parent_id);
            }
        } catch (e) {
            console.error('Batch sync parent progress error:', e);
        }

        res.json({ success: true, deletedCount: ids.length });
    } catch (error) {
        console.error('Batch delete error:', error);
        res.status(500).json({ error: 'Failed to batch delete' });
    }
});

// Batch update status
router.post('/batch-status', authenticateToken, async (req, res) => {
    try {
        const { ids, status } = req.body;
        if (!Array.isArray(ids) || ids.length === 0) {
            return res.status(400).json({ error: 'No tasks selected' });
        }

        const placeholders = ids.map((_, i) => `$${i + 2} `).join(',');
        await run(`UPDATE tasks SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id IN(${placeholders})`, [status, ...ids]);

        res.json({ success: true, updatedCount: ids.length });
    } catch (error) {
        res.status(500).json({ error: 'Failed to batch update status' });
    }
});

module.exports = router;
