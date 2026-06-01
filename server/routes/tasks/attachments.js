/**
 * Tasks Module - Attachments
 * Handles: GET /:id/attachments, POST /:id/attachments, DELETE /attachments/:attachId
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const jwt = require('jsonwebtoken');
const { query, queryOne, run } = require('../../db');
const { authenticateToken, JWT_SECRET } = require('../../middleware/auth');
const { addTaskLog } = require('./comments');

// Setup upload directory
const uploadDir = path.join(__dirname, '../../uploads/tasks');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const taskUpload = multer({
    storage: multer.diskStorage({
        destination: (req, file, cb) => cb(null, uploadDir),
        filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`)
    }),
    limits: { fileSize: 50 * 1024 * 1024 }
});

// Get task attachments
router.get('/:id/attachments', authenticateToken, async (req, res) => {
    try {
        const attachments = await query(`
      SELECT ta.*, u.real_name as uploaded_by_name
      FROM task_attachments ta
      LEFT JOIN users u ON ta.uploaded_by = u.id
      WHERE ta.task_id = $1
      ORDER BY ta.created_at DESC
    `, [req.params.id]);
        res.json({ data: attachments });
    } catch (error) {
        res.status(500).json({ error: 'Failed to get attachments' });
    }
});

// Upload task attachment
router.post('/:id/attachments', authenticateToken, taskUpload.single('file'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
        const id = uuidv4();
        const fileName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');

        // Security: Check permissions
        const task = await queryOne('SELECT creator_id, assignee_id FROM tasks WHERE id = $1', [req.params.id]);
        if (!task) {
            fs.unlinkSync(req.file.path); // Clean up
            return res.status(404).json({ error: 'Task not found' });
        }

        const isParticipant = (task.creator_id === req.user.id) || (task.assignee_id === req.user.id) || (req.user.role === 'admin');
        if (!isParticipant) {
            const collaborator = await queryOne(`
                SELECT 1 FROM task_collaborations 
                WHERE task_id = $1 AND collaborator_id = $2 AND status = 'approved'
             `, [req.params.id, req.user.id]);

            if (!collaborator) {
                fs.unlinkSync(req.file.path);
                return res.status(403).json({ error: '您无权上传附件到此任务' });
            }
        }
        await run(`INSERT INTO task_attachments(id, task_id, file_name, file_path, file_size, file_type, uploaded_by) VALUES($1, $2, $3, $4, $5, $6, $7)`,
            [id, req.params.id, fileName, req.file.path, req.file.size, req.file.mimetype, req.user.id]);
        await addTaskLog(req.params.id, req.user.id, 'attached', null, fileName);
        res.status(201).json({ id, file_name: fileName, success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to upload attachment' });
    }
});

// Download attachment (supports query token auth)
router.get('/attachments/:attachId/download', async (req, res) => {
    const { attachId } = req.params;
    let token = req.query.token;

    if (!token && req.headers['authorization']) {
        token = req.headers['authorization'].split(' ')[1];
    }

    if (!token) {
        return res.status(401).send('Unauthorized: No token provided');
    }

    try {
        jwt.verify(token, JWT_SECRET);

        const attachment = await queryOne('SELECT * FROM task_attachments WHERE id = $1', [attachId]);
        if (!attachment) {
            return res.status(404).send('Attachment not found');
        }

        if (!fs.existsSync(attachment.file_path)) {
            console.error(`File missing on disk: ${attachment.file_path} (ID: ${attachId})`);
            return res.status(404).send('File content not found');
        }

        res.download(attachment.file_path, attachment.file_name);
    } catch (err) {
        console.error('Download auth/token error:', err.message);
        return res.status(403).send('Forbidden: Invalid or expired token');
    }
});

// Delete attachment
router.delete('/attachments/:attachId', authenticateToken, async (req, res) => {
    try {
        const { attachId } = req.params;
        const attachment = await queryOne('SELECT * FROM task_attachments WHERE id = $1', [attachId]);
        if (!attachment) return res.status(404).json({ error: 'Attachment not found' });

        // Permission check
        if (attachment.uploaded_by !== req.user.id && req.user.role !== 'admin') {
            return res.status(403).json({ error: '没有权限删除此附件' });
        }

        // Status check
        const task = await queryOne('SELECT status FROM tasks WHERE id = $1', [attachment.task_id]);
        if (task && (task.status === 'submitted' || task.status === 'completed')) {
            if (req.user.role !== 'admin') {
                return res.status(400).json({ error: '任务已提交，无法删除附件' });
            }
        }

        // Delete from disk
        if (fs.existsSync(attachment.file_path)) {
            try {
                fs.unlinkSync(attachment.file_path);
            } catch (e) {
                console.error('Failed to delete file from disk:', e);
            }
        }

        await run('DELETE FROM task_attachments WHERE id = $1', [attachId]);
        await addTaskLog(attachment.task_id, req.user.id, 'attachment_deleted', null, attachment.file_name);

        res.json({ success: true });
    } catch (error) {
        console.error('Delete attachment error:', error);
        res.status(500).json({ error: 'Failed to delete attachment' });
    }
});

module.exports = router;
module.exports.taskUpload = taskUpload;
