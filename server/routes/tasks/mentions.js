/**
 * Tasks Module - Mentions (@提及)
 * Handles: GET /:id/mentions, POST /:id/mentions, GET /mentions/unread
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../../db');
const { authenticateToken } = require('../../middleware/auth');

// Get mentions in a task
router.get('/:id/mentions', authenticateToken, async (req, res) => {
    try {
        const mentions = await query(`
      SELECT tm.*, 
             u.real_name as mentioned_name, u.avatar as mentioned_avatar,
             mb.real_name as mentioned_by_name
      FROM task_mentions tm
      JOIN users u ON tm.mentioned_user_id = u.id
      JOIN users mb ON tm.mentioned_by = mb.id
      WHERE tm.task_id = $1
      ORDER BY tm.created_at DESC
    `, [req.params.id]);

        res.json({ data: mentions });
    } catch (error) {
        console.error('Get mentions error:', error);
        res.status(500).json({ error: 'Failed to get mentions' });
    }
});

// Create mentions from comment text
router.post('/:id/mentions', authenticateToken, async (req, res) => {
    try {
        const { comment_id, mentioned_user_ids } = req.body;
        const taskId = req.params.id;

        if (!mentioned_user_ids || !Array.isArray(mentioned_user_ids) || mentioned_user_ids.length === 0) {
            return res.status(400).json({ error: '请指定被@的用户' });
        }

        const task = await queryOne('SELECT title FROM tasks WHERE id = $1', [taskId]);
        const mentionerName = req.user.real_name || req.user.username;

        const created = [];
        for (const userId of mentioned_user_ids) {
            if (userId === req.user.id) continue; // Don't mention self

            const id = uuidv4();
            await run(`
        INSERT INTO task_mentions (id, task_id, comment_id, mentioned_user_id, mentioned_by)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (comment_id, mentioned_user_id) DO NOTHING
      `, [id, taskId, comment_id || null, userId, req.user.id]);

            // Send notification
            await run(`
        INSERT INTO notifications (id, user_id, type, title, content, data, created_at)
        VALUES ($1, $2, 'mention', $3, $4, $5, CURRENT_TIMESTAMP)
      `, [
                uuidv4(),
                userId,
                '📢 有人@了您',
                `${mentionerName} 在任务「${task?.title || ''}」中@了您`,
                JSON.stringify({ task_id: taskId, comment_id, link: `/tasks/${taskId}` })
            ]);

            created.push(userId);
        }

        res.status(201).json({ success: true, mentioned: created.length });
    } catch (error) {
        console.error('Create mentions error:', error);
        res.status(500).json({ error: 'Failed to create mentions' });
    }
});

// Get unread mentions for current user
router.get('/mentions/unread', authenticateToken, async (req, res) => {
    try {
        const mentions = await query(`
      SELECT tm.*, 
             t.title as task_title,
             mb.real_name as mentioned_by_name, mb.avatar as mentioned_by_avatar
      FROM task_mentions tm
      JOIN tasks t ON tm.task_id = t.id
      JOIN users mb ON tm.mentioned_by = mb.id
      WHERE tm.mentioned_user_id = $1 AND tm.is_read = false
      ORDER BY tm.created_at DESC
      LIMIT 20
    `, [req.user.id]);

        res.json({ data: mentions, count: mentions.length });
    } catch (error) {
        console.error('Get unread mentions error:', error);
        res.status(500).json({ error: 'Failed to get unread mentions' });
    }
});

// Mark mentions as read
router.post('/mentions/read', authenticateToken, async (req, res) => {
    try {
        const { mention_ids } = req.body;

        if (mention_ids && Array.isArray(mention_ids) && mention_ids.length > 0) {
            const placeholders = mention_ids.map((_, i) => `$${i + 2}`).join(',');
            await run(`
        UPDATE task_mentions SET is_read = true 
        WHERE mentioned_user_id = $1 AND id IN (${placeholders})
      `, [req.user.id, ...mention_ids]);
        } else {
            // Mark all as read
            await run(`
        UPDATE task_mentions SET is_read = true WHERE mentioned_user_id = $1
      `, [req.user.id]);
        }

        res.json({ success: true });
    } catch (error) {
        console.error('Mark mentions read error:', error);
        res.status(500).json({ error: 'Failed to mark mentions as read' });
    }
});

// Helper: Parse @mentions from text
function parseMentions(text) {
    const mentionPattern = /@\[([^\]]+)\]\(([^)]+)\)/g;
    const mentions = [];
    let match;

    while ((match = mentionPattern.exec(text)) !== null) {
        mentions.push({
            name: match[1],
            id: match[2]
        });
    }

    return mentions;
}

module.exports = router;
module.exports.parseMentions = parseMentions;
