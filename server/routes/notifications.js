const express = require('express');
const router = express.Router();
const { query, queryOne, run } = require('../db');
const { authenticateToken } = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');

// 获取当前用户的通知列表
router.get('/', authenticateToken, async (req, res) => {
    try {
        const { unread_only, limit = 20 } = req.query;

        let sql = `
      SELECT id, type, title, content, data, is_read, created_at
      FROM notifications
      WHERE user_id = $1
    `;
        const params = [req.user.id];

        if (unread_only === 'true') {
            sql += ` AND is_read = false`;
        }

        sql += ` ORDER BY created_at DESC LIMIT $2`;
        params.push(parseInt(limit));

        const notifications = await query(sql, params);

        // 获取未读总数
        const countResult = await queryOne(
            'SELECT COUNT(*) as count FROM notifications WHERE user_id = $1 AND is_read = false',
            [req.user.id]
        );

        res.json({
            success: true,
            data: notifications,
            unread_count: parseInt(countResult?.count || 0)
        });
    } catch (error) {
        console.error('Get notifications error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// 标记单条通知为已读
router.post('/:id/read', authenticateToken, async (req, res) => {
    try {
        await run(
            'UPDATE notifications SET is_read = true WHERE id = $1 AND user_id = $2',
            [req.params.id, req.user.id]
        );
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// 标记所有通知为已读
router.post('/read-all', authenticateToken, async (req, res) => {
    try {
        await run(
            'UPDATE notifications SET is_read = true WHERE user_id = $1',
            [req.user.id]
        );
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// 删除通知
router.delete('/:id', authenticateToken, async (req, res) => {
    try {
        await run(
            'DELETE FROM notifications WHERE id = $1 AND user_id = $2',
            [req.params.id, req.user.id]
        );
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

module.exports = router;
