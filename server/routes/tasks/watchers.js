/**
 * Tasks Module - Watchers (关注者)
 * Handles: GET /:id/watchers, POST /:id/watch, DELETE /:id/unwatch, GET /watched
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../../db');
const { authenticateToken } = require('../../middleware/auth');

// Get task watchers
router.get('/:id/watchers', authenticateToken, async (req, res) => {
    try {
        const watchers = await query(`
      SELECT tw.*, u.real_name, u.avatar, u.department_id,
             d.name as department_name
      FROM task_watchers tw
      JOIN users u ON tw.user_id = u.id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE tw.task_id = $1
      ORDER BY tw.created_at ASC
    `, [req.params.id]);

        res.json({ data: watchers });
    } catch (error) {
        console.error('Get watchers error:', error);
        res.status(500).json({ error: 'Failed to get watchers' });
    }
});

// Watch a task
router.post('/:id/watch', authenticateToken, async (req, res) => {
    try {
        const taskId = req.params.id;
        const userId = req.user.id;

        // Check if already watching
        const existing = await queryOne(`
      SELECT id FROM task_watchers WHERE task_id = $1 AND user_id = $2
    `, [taskId, userId]);

        if (existing) {
            return res.status(400).json({ error: '您已关注此任务' });
        }

        const id = uuidv4();
        await run(`
      INSERT INTO task_watchers (id, task_id, user_id, notify_on_change)
      VALUES ($1, $2, $3, true)
    `, [id, taskId, userId]);

        res.status(201).json({ success: true, message: '关注成功' });
    } catch (error) {
        console.error('Watch task error:', error);
        res.status(500).json({ error: 'Failed to watch task' });
    }
});

// Unwatch a task
router.delete('/:id/unwatch', authenticateToken, async (req, res) => {
    try {
        await run(`
      DELETE FROM task_watchers WHERE task_id = $1 AND user_id = $2
    `, [req.params.id, req.user.id]);

        res.json({ success: true, message: '取消关注成功' });
    } catch (error) {
        console.error('Unwatch task error:', error);
        res.status(500).json({ error: 'Failed to unwatch task' });
    }
});

// Check if current user is watching a task
router.get('/:id/watching', authenticateToken, async (req, res) => {
    try {
        const watching = await queryOne(`
      SELECT id FROM task_watchers WHERE task_id = $1 AND user_id = $2
    `, [req.params.id, req.user.id]);

        res.json({ watching: !!watching });
    } catch (error) {
        console.error('Check watching error:', error);
        res.status(500).json({ error: 'Failed to check watching status' });
    }
});

// Get all tasks current user is watching
router.get('/watched/list', authenticateToken, async (req, res) => {
    try {
        const { page = 1, limit = 20 } = req.query;
        const offset = (parseInt(page) - 1) * parseInt(limit);

        const tasks = await query(`
      SELECT t.*, 
             a.real_name as assignee_name,
             c.real_name as creator_name,
             tw.created_at as watched_at
      FROM task_watchers tw
      JOIN tasks t ON tw.task_id = t.id
      LEFT JOIN users a ON t.assignee_id = a.id
      LEFT JOIN users c ON t.creator_id = c.id
      WHERE tw.user_id = $1
      ORDER BY tw.created_at DESC
      LIMIT $2 OFFSET $3
    `, [req.user.id, parseInt(limit), offset]);

        const countResult = await queryOne(`
      SELECT COUNT(*) as total FROM task_watchers WHERE user_id = $1
    `, [req.user.id]);

        res.json({
            data: tasks,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: parseInt(countResult?.total || 0)
            }
        });
    } catch (error) {
        console.error('Get watched tasks error:', error);
        res.status(500).json({ error: 'Failed to get watched tasks' });
    }
});

module.exports = router;
