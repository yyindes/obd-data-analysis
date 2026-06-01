/**
 * Tasks Module - Statistics
 * Handles: GET /stats, GET /stats/work-hours
 */

const express = require('express');
const router = express.Router();
const { query, queryOne } = require('../../db');
const { authenticateToken } = require('../../middleware/auth');

// Get task stats
router.get('/stats', authenticateToken, async (req, res) => {
    try {
        const myTasks = await query(`
      SELECT status, COUNT(*) as count
      FROM tasks
      WHERE assignee_id = $1
      GROUP BY status
    `, [req.user.id]);

        const createdTasks = await query(`
      SELECT status, COUNT(*) as count
      FROM tasks
      WHERE creator_id = $1
      GROUP BY status
    `, [req.user.id]);

        const stats = {
            assigned: { todo: 0, in_progress: 0, completed: 0 },
            created: { todo: 0, in_progress: 0, completed: 0 }
        };

        myTasks.forEach(t => { stats.assigned[t.status] = t.count; });
        createdTasks.forEach(t => { stats.created[t.status] = t.count; });

        res.json(stats);
    } catch (error) {
        res.status(500).json({ error: 'Failed to get stats' });
    }
});

// 工时统计报表
router.get('/stats/work-hours', authenticateToken, async (req, res) => {
    try {
        const { start_date, end_date, user_id } = req.query;

        let whereClause = 'WHERE 1=1';
        const params = [];

        if (start_date) {
            params.push(start_date);
            whereClause += ` AND t.created_at >= $${params.length}`;
        }
        if (end_date) {
            params.push(end_date + ' 23:59:59');
            whereClause += ` AND t.created_at <= $${params.length}`;
        }
        if (user_id) {
            params.push(user_id);
            whereClause += ` AND t.assignee_id = $${params.length}`;
        }

        // 按人员统计
        const byUser = await query(`
      SELECT u.id, u.real_name, 
             SUM(t.work_hours) as total_hours,
             COUNT(*) as task_count,
             SUM(CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END) as completed_count
      FROM tasks t
      JOIN users u ON t.assignee_id = u.id
      ${whereClause}
      GROUP BY u.id, u.real_name
      ORDER BY total_hours DESC
    `, params);

        // 按状态统计
        const byStatus = await query(`
      SELECT status, SUM(work_hours) as total_hours, COUNT(*) as count
      FROM tasks t
      ${whereClause}
      GROUP BY status
    `, params);

        // 本月工时趋势 (按天)
        const today = new Date();
        const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
        const trendParams = [monthStart.toISOString().slice(0, 10)];

        const trend = await query(`
      SELECT DATE(updated_at) as date, SUM(work_hours) as hours
      FROM tasks
      WHERE updated_at >= $1 AND work_hours > 0
      GROUP BY DATE(updated_at)
      ORDER BY date
    `, trendParams);

        res.json({
            byUser,
            byStatus,
            trend,
            summary: {
                totalHours: byUser.reduce((sum, u) => sum + (parseFloat(u.total_hours) || 0), 0),
                totalTasks: byUser.reduce((sum, u) => sum + parseInt(u.task_count), 0),
                completedTasks: byUser.reduce((sum, u) => sum + parseInt(u.completed_count), 0)
            }
        });
    } catch (error) {
        console.error('Work hours stats error:', error);
        res.status(500).json({ error: 'Failed to get work hours stats' });
    }
});

// ==================== 领导层专属看板接口 ====================

// 1. 战略驾驶舱 (Strategic Cockpit) - 总经理/董事长
// 获取全公司宏观数据
router.get('/executive/overview', authenticateToken, async (req, res) => {
    try {
        // 权限检查: 仅 admin, superadmin, GM 有权访问
        const user = await queryOne('SELECT role, position FROM users WHERE id = $1', [req.user.id]);
        const isExec = user.role === 'admin' || user.role === 'superadmin' || ['总经理', '董事长', '副总经理'].includes(user.position);

        if (!isExec) {
            return res.status(403).json({ error: '无权访问战略驾驶舱数据' });
        }

        // 核心指标卡
        const kpi = await queryOne(`
            SELECT 
                COUNT(*) as total_tasks,
                SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_tasks,
                SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_tasks,
                SUM(CASE WHEN due_date < NOW() AND status != 'completed' THEN 1 ELSE 0 END) as overdue_tasks,
                COALESCE(SUM(work_hours), 0) as total_hours
            FROM tasks
        `);
        console.log('DEBUG: Legacy Executive Overview KPI:', kpi);

        // 部门效能对比 (按部门聚合)
        const deptStats = await query(`
            SELECT d.name, 
                   COUNT(t.id) as task_count,
                   SUM(CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END) as completed_count,
                   COALESCE(SUM(t.work_hours), 0) as work_hours
            FROM departments d
            LEFT JOIN users u ON u.department_id = d.id
            LEFT JOIN tasks t ON t.assignee_id = u.id
            WHERE d.id NOT IN ('dept-company', 'dept-management', 'dept-board', 'dept-supervisory', 'dept-party', 'dept-union', 'dept-discipline')
            GROUP BY d.id, d.name
            ORDER BY task_count DESC
        `);

        // 公司任务趋势 (近30天)
        const trend = await query(`
            SELECT TO_CHAR(created_at, 'MM-DD') as date, 
                   COUNT(*) as created,
                   SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed
            FROM tasks 
            WHERE created_at >= NOW() - INTERVAL '30 days'
            GROUP BY TO_CHAR(created_at, 'MM-DD')
            ORDER BY date
        `);

        // 最近完成 (公司层面)
        const recentCompleted = await query(`
            SELECT t.id, t.title, t.completed_at, u.real_name as assignee_name, d.name as dept_name
            FROM tasks t
            JOIN users u ON t.assignee_id = u.id
            JOIN departments d ON u.department_id = d.id
            WHERE t.status = 'completed'
            ORDER BY t.completed_at DESC NULLS LAST
            LIMIT 10
        `);

        // 项目活跃度 (基于项目任务 project_tasks)
        const projectStats = await query(`
            SELECT p.name, COUNT(pt.id) as count
            FROM project_tasks pt
            JOIN projects p ON pt.project_id = p.id
            GROUP BY p.id, p.name
            ORDER BY count DESC
            LIMIT 5
        `);

        res.json({
            kpi: {
                ...kpi,
                completion_rate: kpi.total_tasks ? Math.round((kpi.completed_tasks / kpi.total_tasks) * 100) : 0
            },
            deptStats,
            trend,
            recentCompleted,
            projectStats
        });
    } catch (error) {
        console.error('Executive stats error:', error);
        res.status(500).json({ error: 'Failed to get executive stats' });
    }
});

// 2. 部门作战室 (Dept Command) - 部长
// 获取本部门详细数据
router.get('/department/overview', authenticateToken, async (req, res) => {
    try {
        const { department_id } = req.query;
        let targetDeptId = department_id;

        // 如果未传参，尝试自动获取管理的部门
        if (!targetDeptId) {
            const userDept = await queryOne('SELECT department_id, position FROM users WHERE id = $1', [req.user.id]);
            // 简单的权限校验：如果是部长，默认看自己部门
            targetDeptId = userDept.department_id;
        }

        if (!targetDeptId) {
            return res.status(400).json({ error: '未指定部门且无法自动定位' });
        }

        // 部门概况
        const stats = await queryOne(`
            SELECT 
                COUNT(t.id) as total_tasks,
                SUM(CASE WHEN t.status = 'in_progress' THEN 1 ELSE 0 END) as active_tasks,
                SUM(CASE WHEN t.due_date < NOW() AND t.status != 'completed' THEN 1 ELSE 0 END) as overdue_tasks
            FROM tasks t
            JOIN users u ON t.assignee_id = u.id
            WHERE u.department_id = $1 OR u.department_id IN (SELECT id FROM departments WHERE parent_id = $1)
        `, [targetDeptId]);

        // 员工负载雷达 (Top 10 忙碌)
        const employeeLoad = await query(`
            SELECT u.real_name, u.avatar,
                   COUNT(t.id) as task_count,
                   SUM(CASE WHEN t.status = 'in_progress' THEN 1 ELSE 0 END) as active_count,
                   SUM(CASE WHEN t.due_date < NOW() AND t.status != 'completed' THEN 1 ELSE 0 END) as overdue_count
            FROM users u
            LEFT JOIN tasks t ON t.assignee_id = u.id
            WHERE u.department_id = $1
            GROUP BY u.id, u.real_name, u.avatar
            ORDER BY active_count DESC
            LIMIT 10
        `, [targetDeptId]);

        // 近期完成 (最新 5 条)
        const recentCompleted = await query(`
            SELECT t.id, t.title, t.completed_at, u.real_name as assignee_name
            FROM tasks t
            JOIN users u ON t.assignee_id = u.id
            WHERE (u.department_id = $1 OR u.department_id IN (SELECT id FROM departments WHERE parent_id = $1))
              AND t.status = 'completed'
            ORDER BY t.completed_at DESC NULLS LAST
            LIMIT 5
        `, [targetDeptId]);

        // 项目分布 (修正：查询 project_tasks 表)
        const projectStats = await query(`
            SELECT p.name, COUNT(pt.id) as count
            FROM project_tasks pt
            JOIN projects p ON pt.project_id = p.id
            JOIN users u ON pt.assignee_id = u.id
            WHERE u.department_id = $1
            GROUP BY p.id, p.name
            LIMIT 5
        `, [targetDeptId]);

        // 优先级分布
        const priorityStats = await query(`
            SELECT priority, COUNT(t.id) as count
            FROM tasks t
            JOIN users u ON t.assignee_id = u.id
            WHERE u.department_id = $1 AND t.status != 'completed'
            GROUP BY priority
        `, [targetDeptId]);

        res.json({
            stats,
            employeeLoad,
            recentCompleted,
            projectStats,
            priorityStats
        });
    } catch (error) {
        console.error('Department stats error:', error);
        res.status(500).json({ error: 'Failed to get department stats' });
    }
});

// 3. 智能风控雷达 (Risk Radar) - 通用
// 扫描逾期、停滞风险
router.get('/risk-radar', authenticateToken, async (req, res) => {
    try {
        const { scope = 'company' } = req.query; // scope: company | department

        let userFilter = '';
        const params = [];

        if (scope === 'department') {
            const user = await queryOne('SELECT department_id FROM users WHERE id = $1', [req.user.id]);
            params.push(user.department_id);
            userFilter = `AND u.department_id = $1`;
        }

        // 严重逾期任务 (逾期超过3天)
        const criticalOverdue = await query(`
            SELECT t.id, t.title, t.due_date, u.real_name as assignee
            FROM tasks t
            JOIN users u ON t.assignee_id = u.id
            WHERE t.status != 'completed' 
            AND t.due_date < NOW() - INTERVAL '3 days'
            ${userFilter}
            ORDER BY t.due_date ASC
            LIMIT 5
        `, params);

        // 长期停滞任务 (超过7天无更新且未完成)
        const stalledTasks = await query(`
            SELECT t.id, t.title, t.updated_at, u.real_name as assignee
            FROM tasks t
            JOIN users u ON t.assignee_id = u.id
            WHERE t.status IN ('in_progress', 'pending')
            AND t.updated_at < NOW() - INTERVAL '7 days'
            ${userFilter}
            ORDER BY t.updated_at ASC
            LIMIT 5
        `, params);

        res.json({
            criticalOverdue,
            stalledTasks
        });
    } catch (error) {
        console.error('Risk radar error:', error);
        res.status(500).json({ error: 'Failed to get risk radar' });
    }
});

module.exports = router;
