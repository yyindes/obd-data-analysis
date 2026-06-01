const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Check if user has announcement publish permission
function hasAnnouncementPermission(user) {
  if (!user) return false;
  // Admin and superadmin have all permissions
  if (user.role === 'admin' || user.role === 'superadmin') return true;
  // Check user permissions field
  const permissions = user.permissions || '';
  return permissions.includes('announcement:publish') || permissions.includes('*');
}

// Get announcement list
router.get('/', async (req, res) => {
  try {
    const { type, page = 1, limit = 10 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    // 只显示已发布 且 (无定时发布 或 定时发布时间已到) 且 (无过期时间 或 未过期)
    let whereClause = `WHERE a.status = 'published' 
      AND (a.publish_at IS NULL OR a.publish_at <= NOW()) 
      AND (a.expire_at IS NULL OR a.expire_at > NOW())`;
    const params = [];

    if (type) {
      whereClause += ' AND a.type = $1';
      params.push(type);
    }

    const countResult = await queryOne(`SELECT COUNT(*) as total FROM announcements a ${whereClause}`, params);
    const total = countResult?.total || 0;

    const announcements = await query(`
      SELECT a.*, u.real_name as author_name, d.name as department_name
      FROM announcements a
      JOIN users u ON a.author_id = u.id
      LEFT JOIN departments d ON u.department_id = d.id
      ${whereClause}
      ORDER BY a.is_top DESC, a.publish_at DESC, a.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `, [...params, parseInt(limit), offset]);

    res.json({
      data: announcements,
      pagination: { page: parseInt(page), limit: parseInt(limit), total, totalPages: Math.ceil(total / parseInt(limit)) }
    });
  } catch (error) {
    console.error('Get announcements error:', error);
    res.status(500).json({ error: 'Failed to get announcements' });
  }
});

// Get single announcement
router.get('/:id', async (req, res) => {
  try {
    const announcement = await queryOne(`
      SELECT a.*, u.real_name as author_name, d.name as department_name
      FROM announcements a
      JOIN users u ON a.author_id = u.id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE a.id = $1
    `, [req.params.id]);

    if (!announcement) {
      return res.status(404).json({ error: 'Announcement not found' });
    }

    // Get attachments
    const attachments = await query(
      'SELECT id, file_name, file_url, file_size, file_type FROM announcement_attachments WHERE announcement_id = $1',
      [req.params.id]
    );
    announcement.attachments = attachments;

    // Increase view count
    await run('UPDATE announcements SET view_count = view_count + 1 WHERE id = $1', [req.params.id]);
    announcement.view_count += 1;

    res.json(announcement);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get announcement detail' });
  }
});

// Create announcement
router.post('/', authenticateToken, async (req, res) => {
  try {
    // Check permission
    if (!hasAnnouncementPermission(req.user)) {
      return res.status(403).json({ error: 'No permission to publish announcement' });
    }

    const { title, content, type, priority, is_top, expire_at, publish_at, attachments } = req.body;

    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content cannot be empty' });
    }

    const announcementId = uuidv4();
    // 如果设置了定时发布时间，使用它；否则立即发布
    const publishTime = publish_at || new Date().toISOString();
    await run(`
      INSERT INTO announcements (id, title, content, type, priority, author_id, is_top, expire_at, publish_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    `, [announcementId, title, content, type || 'notice', priority || 'normal', req.user.id, is_top ? 1 : 0, expire_at || null, publishTime]);

    // Save attachments
    if (attachments && attachments.length > 0) {
      for (const att of attachments) {
        const attId = uuidv4();
        await run(`
          INSERT INTO announcement_attachments (id, announcement_id, file_name, file_url, file_size, file_type, uploaded_by)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
        `, [attId, announcementId, att.file_name, att.file_url, att.file_size || 0, att.file_type || '', req.user.id]);
      }
    }

    const announcement = await queryOne(`
      SELECT a.*, u.real_name as author_name, d.name as department_name
      FROM announcements a
      JOIN users u ON a.author_id = u.id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE a.id = $1
    `, [announcementId]);

    res.status(201).json(announcement);
  } catch (error) {
    console.error('Create announcement error:', error);
    res.status(500).json({ error: 'Failed to create announcement' });
  }
});

// Update announcement
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    // Check permission
    if (!hasAnnouncementPermission(req.user)) {
      return res.status(403).json({ error: 'No permission to edit announcement' });
    }

    const announcementId = req.params.id;
    const { title, content, type, priority, is_top, status, expire_at, attachments } = req.body;

    const existing = await queryOne('SELECT * FROM announcements WHERE id = $1', [announcementId]);
    if (!existing) {
      return res.status(404).json({ error: 'Announcement not found' });
    }

    const updates = [];
    const params = [];

    if (title) { updates.push(`title = $${params.length + 1}`); params.push(title); }
    if (content) { updates.push(`content = $${params.length + 1}`); params.push(content); }
    if (type) { updates.push(`type = $${params.length + 1}`); params.push(type); }
    if (priority) { updates.push(`priority = $${params.length + 1}`); params.push(priority); }
    if (is_top !== undefined) { updates.push(`is_top = $${params.length + 1}`); params.push(is_top ? 1 : 0); }
    if (status) { updates.push(`status = $${params.length + 1}`); params.push(status); }
    if (expire_at !== undefined) { updates.push(`expire_at = $${params.length + 1}`); params.push(expire_at || null); }

    if (updates.length > 0) {
      params.push(announcementId);
      await run(`UPDATE announcements SET ${updates.join(', ')} WHERE id = $${params.length}`, params);
    }

    // Update attachments: delete old ones, add new ones
    if (attachments !== undefined) {
      await run('DELETE FROM announcement_attachments WHERE announcement_id = $1', [announcementId]);
      if (attachments && attachments.length > 0) {
        for (const att of attachments) {
          const attId = uuidv4();
          await run(`
            INSERT INTO announcement_attachments (id, announcement_id, file_name, file_url, file_size, file_type, uploaded_by)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
          `, [attId, announcementId, att.file_name, att.file_url, att.file_size || 0, att.file_type || '', req.user.id]);
        }
      }
    }

    const announcement = await queryOne(`
      SELECT a.*, u.real_name as author_name, d.name as department_name
      FROM announcements a
      JOIN users u ON a.author_id = u.id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE a.id = $1
    `, [announcementId]);

    res.json(announcement);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update announcement' });
  }
});

// Delete announcement
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    // Check permission
    if (!hasAnnouncementPermission(req.user)) {
      return res.status(403).json({ error: 'No permission to delete announcement' });
    }

    await run('DELETE FROM announcement_attachments WHERE announcement_id = $1', [req.params.id]);
    await run('DELETE FROM announcement_reads WHERE announcement_id = $1', [req.params.id]);
    await run('DELETE FROM announcements WHERE id = $1', [req.params.id]);
    res.json({ message: 'Announcement deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete announcement' });
  }
});

// Mark as read
router.post('/:id/read', authenticateToken, async (req, res) => {
  try {
    const existing = await queryOne(
      'SELECT id FROM announcement_reads WHERE announcement_id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );

    if (!existing) {
      const readId = uuidv4();
      await run(
        'INSERT INTO announcement_reads (id, announcement_id, user_id) VALUES ($1, $2, $3)',
        [readId, req.params.id, req.user.id]
      );
    }

    res.json({ message: 'Marked as read' });
  } catch (error) {
    res.status(500).json({ error: 'Operation failed' });
  }
});

// Mark ALL as read
router.post('/read-all', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    // Find all unread announcements
    const unread = await query(`
      SELECT a.id FROM announcements a
      WHERE a.status = 'published'
      AND (a.expire_at IS NULL OR a.expire_at > NOW())
      AND a.id NOT IN (SELECT announcement_id FROM announcement_reads WHERE user_id = $1)
    `, [userId]);

    if (unread.length > 0) {
      // Batch insert
      // Postgres doesn't have a simple bulk insert from JS 'run' helper typically, 
      // but we can loop (ok for reasonable number of notifications) or construct a query.
      // For safety and simplicity in this context, we'll loop parallel promises.

      const promises = unread.map(row => {
        const readId = uuidv4();
        return run(
          'INSERT INTO announcement_reads (id, announcement_id, user_id) VALUES ($1, $2, $3)',
          [readId, row.id, userId]
        );
      });

      await Promise.all(promises);
    }

    res.json({ success: true, count: unread.length });
  } catch (error) {
    console.error('Mark all read error:', error);
    res.status(500).json({ error: 'Operation failed' });
  }
});

// Get announcement readers list
router.get('/:id/readers', authenticateToken, async (req, res) => {
  try {
    const readers = await query(`
      SELECT u.id, u.real_name, u.username, d.name as department_name, ar.read_at
      FROM announcement_reads ar
      JOIN users u ON ar.user_id = u.id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE ar.announcement_id = $1
      ORDER BY ar.read_at DESC
    `, [req.params.id]);

    res.json(readers);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get readers list' });
  }
});

module.exports = router;
