/**
 * Tasks Module - Dependencies Management
 * Handles: GET /:id/dependencies, POST /:id/dependencies, DELETE /dependencies/:depId
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../../db');
const { authenticateToken } = require('../../middleware/auth');

// Get task dependencies
router.get('/:id/dependencies', authenticateToken, async (req, res) => {
    try {
        const dependencies = await query(`
      SELECT td.*, 
             t.title as depends_on_title, 
             t.status as depends_on_status,
             t.progress as depends_on_progress,
             t.due_date as depends_on_due_date,
             u.real_name as created_by_name
      FROM task_dependencies td
      LEFT JOIN tasks t ON td.depends_on = t.id
      LEFT JOIN users u ON td.created_by = u.id
      WHERE td.task_id = $1
      ORDER BY td.created_at ASC
    `, [req.params.id]);

        // Also get reverse dependencies (tasks that depend on this task)
        const dependents = await query(`
      SELECT td.*, 
             t.title as dependent_title,
             t.status as dependent_status
      FROM task_dependencies td
      LEFT JOIN tasks t ON td.task_id = t.id
      WHERE td.depends_on = $1
      ORDER BY td.created_at ASC
    `, [req.params.id]);

        res.json({
            data: {
                dependencies,  // Tasks this task depends on
                dependents     // Tasks that depend on this task
            }
        });
    } catch (error) {
        console.error('Get dependencies error:', error);
        res.status(500).json({ error: 'Failed to get dependencies' });
    }
});

// Add task dependency
router.post('/:id/dependencies', authenticateToken, async (req, res) => {
    try {
        const { depends_on, dependency_type, lag_days } = req.body;
        const taskId = req.params.id;

        if (!depends_on) {
            return res.status(400).json({ error: '请选择前置任务' });
        }

        if (depends_on === taskId) {
            return res.status(400).json({ error: '任务不能依赖自己' });
        }

        // Check for circular dependency
        const wouldCycle = await checkCircularDependency(taskId, depends_on);
        if (wouldCycle) {
            return res.status(400).json({ error: '添加此依赖会导致循环依赖' });
        }

        // Check if dependency already exists
        const existing = await queryOne(`
      SELECT id FROM task_dependencies 
      WHERE task_id = $1 AND depends_on = $2
    `, [taskId, depends_on]);

        if (existing) {
            return res.status(400).json({ error: '此依赖关系已存在' });
        }

        const id = uuidv4();
        await run(`
      INSERT INTO task_dependencies (id, task_id, depends_on, dependency_type, lag_days, created_by)
      VALUES ($1, $2, $3, $4, $5, $6)
    `, [id, taskId, depends_on, dependency_type || 'finish_to_start', lag_days || 0, req.user.id]);

        const dependency = await queryOne(`
      SELECT td.*, t.title as depends_on_title
      FROM task_dependencies td
      LEFT JOIN tasks t ON td.depends_on = t.id
      WHERE td.id = $1
    `, [id]);

        res.status(201).json(dependency);
    } catch (error) {
        console.error('Add dependency error:', error);
        res.status(500).json({ error: 'Failed to add dependency' });
    }
});

// Delete task dependency
router.delete('/dependencies/:depId', authenticateToken, async (req, res) => {
    try {
        const dep = await queryOne('SELECT * FROM task_dependencies WHERE id = $1', [req.params.depId]);
        if (!dep) {
            return res.status(404).json({ error: 'Dependency not found' });
        }

        await run('DELETE FROM task_dependencies WHERE id = $1', [req.params.depId]);
        res.json({ success: true });
    } catch (error) {
        console.error('Delete dependency error:', error);
        res.status(500).json({ error: 'Failed to delete dependency' });
    }
});

// Helper: Check for circular dependency using DFS
async function checkCircularDependency(taskId, newDependsOn) {
    const visited = new Set();
    const stack = [newDependsOn];

    while (stack.length > 0) {
        const current = stack.pop();

        if (current === taskId) {
            return true; // Cycle detected
        }

        if (visited.has(current)) {
            continue;
        }
        visited.add(current);

        // Get dependencies of current task
        const deps = await query(`
      SELECT depends_on FROM task_dependencies WHERE task_id = $1
    `, [current]);

        for (const dep of deps) {
            stack.push(dep.depends_on);
        }
    }

    return false;
}

// Get all dependency links for Gantt chart visualization
router.get('/gantt/dependencies', authenticateToken, async (req, res) => {
    try {
        const links = await query(`
      SELECT td.id, td.task_id as source, td.depends_on as target, td.dependency_type, td.lag_days
      FROM task_dependencies td
      JOIN tasks t1 ON td.task_id = t1.id
      JOIN tasks t2 ON td.depends_on = t2.id
    `);

        res.json({ data: links });
    } catch (error) {
        console.error('Get gantt dependencies error:', error);
        res.status(500).json({ error: 'Failed to get gantt dependencies' });
    }
});

module.exports = router;
