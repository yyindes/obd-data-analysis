/**
 * Tasks Module - Tags
 * Handles: GET /tags, POST /tags, POST /:id/tags, DELETE /:id/tags/:tagId
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../../db');
const { authenticateToken } = require('../../middleware/auth');

// Get all tags
router.get('/tags', authenticateToken, async (req, res) => {
    try {
        const tags = await query('SELECT * FROM tags ORDER BY name ASC');
        res.json({ data: tags });
    } catch (error) {
        res.status(500).json({ error: 'Failed to get tags' });
    }
});

// Create tag
router.post('/tags', authenticateToken, async (req, res) => {
    try {
        const { name, color } = req.body;
        if (!name?.trim()) {
            return res.status(400).json({ error: 'Tag name required' });
        }

        const existing = await queryOne('SELECT id FROM tags WHERE name = $1', [name]);
        if (existing) {
            return res.status(400).json({ error: 'Tag already exists' });
        }

        const id = uuidv4();
        await run('INSERT INTO tags (id, name, color) VALUES ($1, $2, $3)', [id, name, color || '#808080']);

        res.status(201).json({ id, name, color: color || '#808080' });
    } catch (error) {
        console.error('Create tag error:', error);
        res.status(500).json({ error: 'Failed to create tag' });
    }
});

// Add tag to task
router.post('/:id/tags', authenticateToken, async (req, res) => {
    try {
        const { tagId } = req.body;
        if (!tagId) return res.status(400).json({ error: 'Tag ID is required' });

        const tag = await queryOne('SELECT id FROM tags WHERE id = $1', [tagId]);
        if (!tag) return res.status(404).json({ error: 'Tag not found' });

        await run('INSERT INTO task_tags (task_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
            [req.params.id, tagId]);

        await run(`INSERT INTO task_logs (id, task_id, user_id, action, new_value) VALUES ($1, $2, $3, $4, $5)`,
            [uuidv4(), req.params.id, req.user.id, 'tag_added', tagId]);

        res.json({ success: true });
    } catch (error) {
        console.error('Add tag error:', error);
        res.status(500).json({ error: 'Failed to add tag to task' });
    }
});

// Remove tag from task
router.delete('/:id/tags/:tagId', authenticateToken, async (req, res) => {
    try {
        await run('DELETE FROM task_tags WHERE task_id = $1 AND tag_id = $2',
            [req.params.id, req.params.tagId]);
        res.json({ success: true });
    } catch (error) {
        console.error('Remove tag error:', error);
        res.status(500).json({ error: 'Failed to remove tag' });
    }
});

// Get task tags
router.get('/:id/tags', authenticateToken, async (req, res) => {
    try {
        const tags = await query(`
      SELECT t.* FROM tags t
      JOIN task_tags tt ON t.id = tt.tag_id
      WHERE tt.task_id = $1
    `, [req.params.id]);
        res.json({ data: tags });
    } catch (error) {
        res.status(500).json({ error: 'Failed to get task tags' });
    }
});

module.exports = router;
