/**
 * Tasks Module - Templates
 * Handles: GET /templates/list, POST /templates, POST /from-template/:templateId, DELETE /templates/:id
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../../db');
const { authenticateToken } = require('../../middleware/auth');

// Get template list
router.get('/templates/list', authenticateToken, async (req, res) => {
    try {
        const templates = await query(`
      SELECT t.*, u.real_name as creator_name
      FROM task_templates t
      LEFT JOIN users u ON t.created_by = u.id
      WHERE t.is_public = true OR t.created_by = $1
      ORDER BY t.use_count DESC, t.created_at DESC
      LIMIT 50
    `, [req.user.id]);
        res.json({ data: templates });
    } catch (error) {
        console.error('Get templates error:', error);
        res.status(500).json({ error: 'Failed to get templates' });
    }
});

// Save task as template
router.post('/templates', authenticateToken, async (req, res) => {
    try {
        const { name, description, priority, task_id } = req.body;
        if (!name?.trim()) return res.status(400).json({ error: '模板名称不能为空' });

        let templateData = { priority: priority || 'medium', description: description || '' };

        if (task_id) {
            const task = await queryOne('SELECT title, description, priority FROM tasks WHERE id = $1', [task_id]);
            if (task) {
                templateData = {
                    priority: task.priority,
                    description: task.description
                };
            }
        }

        const id = uuidv4();
        await run(`
      INSERT INTO task_templates(id, name, description, priority, created_by, is_public)
      VALUES($1, $2, $3, $4, $5, false)
    `, [id, name, templateData.description, templateData.priority, req.user.id]);

        res.status(201).json({ success: true, id, message: '模板保存成功' });
    } catch (error) {
        console.error('Create template error:', error);
        res.status(500).json({ error: 'Failed to create template' });
    }
});

// Create task from template
router.post('/from-template/:templateId', authenticateToken, async (req, res) => {
    try {
        const { assignee_id, due_date, title_suffix } = req.body;
        const template = await queryOne('SELECT * FROM task_templates WHERE id = $1', [req.params.templateId]);

        if (!template) return res.status(404).json({ error: '模板不存在' });

        const taskId = uuidv4();
        const taskTitle = title_suffix ? `${template.name} - ${title_suffix}` : template.name;

        await run(`
      INSERT INTO tasks(id, title, description, assignee_id, creator_id, priority, due_date, status)
      VALUES($1, $2, $3, $4, $5, $6, $7, 'pending')
    `, [taskId, taskTitle, template.description, assignee_id || null, req.user.id, template.priority, due_date || null]);

        // Update template use count
        await run('UPDATE task_templates SET use_count = use_count + 1 WHERE id = $1', [req.params.templateId]);

        // Send notification
        if (assignee_id && assignee_id !== req.user.id) {
            const creatorName = req.user.real_name || req.user.username || '某用户';
            await run(`
        INSERT INTO notifications(id, user_id, type, title, content, data, created_at)
        VALUES($1, $2, 'task_assigned', $3, $4, $5, CURRENT_TIMESTAMP)
      `, [uuidv4(), assignee_id, '📋 新任务分配', `${creatorName} 给您分配了任务: ${taskTitle}`, JSON.stringify({ task_id: taskId, link: `/tasks/${taskId}` })]);
        }

        const task = await queryOne(`
      SELECT t.*, a.real_name as assignee_name, c.real_name as creator_name
      FROM tasks t LEFT JOIN users a ON t.assignee_id = a.id LEFT JOIN users c ON t.creator_id = c.id
      WHERE t.id = $1
    `, [taskId]);

        res.status(201).json(task);
    } catch (error) {
        console.error('Create from template error:', error);
        res.status(500).json({ error: 'Failed to create task from template' });
    }
});

// Delete template
router.delete('/templates/:id', authenticateToken, async (req, res) => {
    try {
        const template = await queryOne('SELECT created_by FROM task_templates WHERE id = $1', [req.params.id]);
        if (!template) return res.status(404).json({ error: '模板不存在' });
        if (template.created_by !== req.user.id && req.user.role !== 'admin') {
            return res.status(403).json({ error: '无权删除此模板' });
        }
        await run('DELETE FROM task_templates WHERE id = $1', [req.params.id]);
        res.json({ success: true, message: '模板已删除' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete template' });
    }
});

module.exports = router;
