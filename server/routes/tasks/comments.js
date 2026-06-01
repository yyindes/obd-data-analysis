/**
 * Tasks Module - Comments & Logs
 * Handles: GET /:id/comments, POST /:id/comments, GET /:id/logs
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { query, run } = require('../../db');
const { authenticateToken } = require('../../middleware/auth');

// Helper: Add task log
const addTaskLog = async (taskId, userId, action, oldValue = null, newValue = null) => {
    try {
        await run(`INSERT INTO task_logs(id, task_id, user_id, action, old_value, new_value) VALUES($1, $2, $3, $4, $5, $6)`,
            [uuidv4(), taskId, userId, action, oldValue, newValue]);
    } catch (e) { console.log('Task log error:', e.message); }
};

// Get task comments
router.get('/:id/comments', authenticateToken, async (req, res) => {
    try {
        const comments = await query(`
      SELECT tc.*, u.real_name as user_name, u.avatar
      FROM task_comments tc
      LEFT JOIN users u ON tc.user_id = u.id
      WHERE tc.task_id = $1
      ORDER BY tc.created_at ASC
    `, [req.params.id]);
        res.json({ data: comments });
    } catch (error) {
        res.status(500).json({ error: 'Failed to get comments' });
    }
});

// Add task comment
router.post('/:id/comments', authenticateToken, async (req, res) => {
    try {
        const { content } = req.body;
        if (!content?.trim()) {
            return res.status(400).json({ error: 'Comment content required' });
        }
        const id = uuidv4();
        await run(`INSERT INTO task_comments(id, task_id, user_id, content) VALUES($1, $2, $3, $4)`,
            [id, req.params.id, req.user.id, content]);
        await addTaskLog(req.params.id, req.user.id, 'commented', null, content.substring(0, 100));
        res.status(201).json({ id, content, success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to add comment' });
    }
});

// Get task logs
router.get('/:id/logs', authenticateToken, async (req, res) => {
    try {
        const logs = await query(`
      SELECT tl.*, u.real_name as user_name, u.avatar
      FROM task_logs tl
      LEFT JOIN users u ON tl.user_id = u.id
      WHERE tl.task_id = $1
      ORDER BY tl.created_at DESC
      LIMIT 100
    `, [req.params.id]);
        res.json({ data: logs });
    } catch (error) {
        res.status(500).json({ error: 'Failed to get logs' });
    }
});

module.exports = router;
module.exports.addTaskLog = addTaskLog;
