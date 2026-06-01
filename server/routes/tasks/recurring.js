/**
 * Tasks Module - Recurring Tasks
 * Handles: POST /:id/recurrence, DELETE /:id/recurrence, GET /recurring/templates
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../../db');
const { authenticateToken } = require('../../middleware/auth');

// Common recurrence presets
const RECURRENCE_PRESETS = {
    daily: 'FREQ=DAILY',
    weekdays: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR',
    weekly: 'FREQ=WEEKLY',
    biweekly: 'FREQ=WEEKLY;INTERVAL=2',
    monthly: 'FREQ=MONTHLY',
    quarterly: 'FREQ=MONTHLY;INTERVAL=3',
    yearly: 'FREQ=YEARLY'
};

// Set task as recurring
router.post('/:id/recurrence', authenticateToken, async (req, res) => {
    try {
        const { preset, custom_rule, end_date } = req.body;
        const taskId = req.params.id;

        const task = await queryOne('SELECT * FROM tasks WHERE id = $1', [taskId]);
        if (!task) {
            return res.status(404).json({ error: 'Task not found' });
        }

        // Permission check
        const isAdmin = req.user.role === 'admin' || req.user.role === 'superadmin';
        const isCreator = task.creator_id === req.user.id;
        if (!isAdmin && !isCreator) {
            return res.status(403).json({ error: '只有创建者可以设置周期' });
        }

        const rule = custom_rule || RECURRENCE_PRESETS[preset];
        if (!rule) {
            return res.status(400).json({ error: '请选择周期规则或自定义规则' });
        }

        await run(`
      UPDATE tasks 
      SET recurrence_rule = $1, recurrence_end = $2, is_recurring_template = true, updated_at = CURRENT_TIMESTAMP
      WHERE id = $3
    `, [rule, end_date || null, taskId]);

        res.json({
            success: true,
            message: '周期任务设置成功',
            recurrence_rule: rule,
            recurrence_end: end_date
        });
    } catch (error) {
        console.error('Set recurrence error:', error);
        res.status(500).json({ error: 'Failed to set recurrence' });
    }
});

// Remove recurrence from task
router.delete('/:id/recurrence', authenticateToken, async (req, res) => {
    try {
        const taskId = req.params.id;
        const task = await queryOne('SELECT * FROM tasks WHERE id = $1', [taskId]);
        if (!task) {
            return res.status(404).json({ error: 'Task not found' });
        }

        await run(`
      UPDATE tasks 
      SET recurrence_rule = NULL, recurrence_end = NULL, is_recurring_template = false, updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
    `, [taskId]);

        res.json({ success: true, message: '周期设置已移除' });
    } catch (error) {
        console.error('Remove recurrence error:', error);
        res.status(500).json({ error: 'Failed to remove recurrence' });
    }
});

// Get all recurring task templates
router.get('/recurring/templates', authenticateToken, async (req, res) => {
    try {
        const templates = await query(`
      SELECT t.*, 
             u.real_name as creator_name,
             a.real_name as assignee_name,
             (SELECT COUNT(*) FROM tasks WHERE parent_recurring_id = t.id) as instance_count
      FROM tasks t
      LEFT JOIN users u ON t.creator_id = u.id
      LEFT JOIN users a ON t.assignee_id = a.id
      WHERE t.is_recurring_template = true
      ORDER BY t.created_at DESC
    `);

        res.json({ data: templates });
    } catch (error) {
        console.error('Get recurring templates error:', error);
        res.status(500).json({ error: 'Failed to get recurring templates' });
    }
});

// Get recurrence presets
router.get('/recurring/presets', authenticateToken, async (req, res) => {
    res.json({
        presets: [
            { key: 'daily', label: '每天', rule: RECURRENCE_PRESETS.daily },
            { key: 'weekdays', label: '工作日', rule: RECURRENCE_PRESETS.weekdays },
            { key: 'weekly', label: '每周', rule: RECURRENCE_PRESETS.weekly },
            { key: 'biweekly', label: '每两周', rule: RECURRENCE_PRESETS.biweekly },
            { key: 'monthly', label: '每月', rule: RECURRENCE_PRESETS.monthly },
            { key: 'quarterly', label: '每季度', rule: RECURRENCE_PRESETS.quarterly },
            { key: 'yearly', label: '每年', rule: RECURRENCE_PRESETS.yearly }
        ]
    });
});

// Get instances of a recurring task
router.get('/:id/recurrence/instances', authenticateToken, async (req, res) => {
    try {
        const instances = await query(`
      SELECT t.*, a.real_name as assignee_name
      FROM tasks t
      LEFT JOIN users a ON t.assignee_id = a.id
      WHERE t.parent_recurring_id = $1
      ORDER BY t.created_at DESC
      LIMIT 50
    `, [req.params.id]);

        res.json({ data: instances });
    } catch (error) {
        console.error('Get recurrence instances error:', error);
        res.status(500).json({ error: 'Failed to get instances' });
    }
});

module.exports = router;
module.exports.RECURRENCE_PRESETS = RECURRENCE_PRESETS;
