/**
 * Tasks Module - Subtasks
 * Handles: GET /:id/subtasks, POST /:id/subtasks
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../../db');
const { authenticateToken } = require('../../middleware/auth');
const { syncParentProgress } = require('./progress');

// Get subtasks
router.get('/:id/subtasks', authenticateToken, async (req, res) => {
    try {
        const subtasks = await query(`
      SELECT t.*, a.real_name as assignee_name
      FROM tasks t
      LEFT JOIN users a ON t.assignee_id = a.id
      WHERE t.parent_id = $1
      ORDER BY t.created_at ASC
    `, [req.params.id]);
        res.json({ data: subtasks });
    } catch (error) {
        res.status(500).json({ error: 'Failed to get subtasks' });
    }
});

// Create subtask
router.post('/:id/subtasks', authenticateToken, async (req, res) => {
    try {
        const { title, description, assignee_id, priority, due_date } = req.body;

        if (!title?.trim()) {
            return res.status(400).json({ error: 'Subtask title required' });
        }

        // Verify parent task exists
        const parentTask = await queryOne('SELECT id, creator_id FROM tasks WHERE id = $1', [req.params.id]);
        if (!parentTask) {
            return res.status(404).json({ error: 'Parent task not found' });
        }


        const taskId = uuidv4();
        await run(`
          INSERT INTO tasks (id, title, description, assignee_id, creator_id, priority, due_date, parent_id, status)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending')
        `, [taskId, title, description || '', assignee_id || null, req.user.id, priority || 'medium', due_date || null, req.params.id]);

        // Sync parent progress
        await syncParentProgress(req.params.id);

        // Send notification
        if (assignee_id && assignee_id !== req.user.id) {
            const creatorName = req.user.real_name || req.user.username || '某用户';
            await run(`
        INSERT INTO notifications(id, user_id, type, title, content, data, created_at)
        VALUES($1, $2, 'task_assigned', $3, $4, $5, CURRENT_TIMESTAMP)
      `, [
                uuidv4(),
                assignee_id,
                '📋 新子任务分配',
                `${creatorName} 给您分配了子任务: ${title}`,
                JSON.stringify({ task_id: taskId, parent_id: req.params.id, link: `/tasks/${taskId}` })
            ]);
        }

        const task = await queryOne(`
      SELECT t.*, a.real_name as assignee_name
      FROM tasks t
      LEFT JOIN users a ON t.assignee_id = a.id
      WHERE t.id = $1
    `, [taskId]);

        res.status(201).json(task);
    } catch (error) {
        console.error('Create subtask error:', error);
        res.status(500).json({ error: 'Failed to create subtask' });
    }
});

// Batch distribute task (Create multiple subtasks)
router.post('/:id/distribute', authenticateToken, async (req, res) => {
    try {
        const { assignee_ids, instruction, due_date, priority } = req.body;
        const parentId = req.params.id;

        if (!Array.isArray(assignee_ids) || assignee_ids.length === 0) {
            return res.status(400).json({ error: '请选择至少一位分发对象' });
        }

        const parentTask = await queryOne('SELECT title, description FROM tasks WHERE id = $1', [parentId]);
        if (!parentTask) return res.status(404).json({ error: 'Parent task not found' });

        const createdTasks = [];
        const creatorName = req.user.real_name || req.user.username || '管理员';

        for (const assigneeId of assignee_ids) {
            // Get Assignee Name for personalized title
            const assignee = await queryOne('SELECT real_name FROM users WHERE id = $1', [assigneeId]);
            const assigneeName = assignee?.real_name || '成员';

            const subtaskId = uuidv4();
            const title = `[分发] ${parentTask.title} - ${assigneeName}`;
            const description = instruction || parentTask.description;

            await run(`
                INSERT INTO tasks (id, title, description, assignee_id, creator_id, priority, due_date, parent_id, status, created_at)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', CURRENT_TIMESTAMP)
            `, [subtaskId, title, description, assigneeId, req.user.id, priority || 'medium', due_date || null, parentId]);

            // Notify
            await run(`
                INSERT INTO notifications(id, user_id, type, title, content, data, created_at)
                VALUES($1, $2, 'task_assigned', $3, $4, $5, CURRENT_TIMESTAMP)
            `, [
                uuidv4(),
                assigneeId,
                '📋 任务分发',
                `${creatorName} 向您分发了任务: ${title}`,
                JSON.stringify({ task_id: subtaskId, parent_id: parentId, link: `/tasks/${subtaskId}` })
            ]);

            createdTasks.push({ id: subtaskId, title, assignee_id: assigneeId });
        }

        // Sync parent
        await syncParentProgress(parentId);

        res.json({ success: true, count: createdTasks.length, tasks: createdTasks });
    } catch (error) {
        console.error('Distribute task error:', error);
        res.status(500).json({ error: '分发任务失败' });
    }
});

module.exports = router;
