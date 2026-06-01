/**
 * Tasks Module - Workflow Integration
 * Handles: GET /:id/workflows (get related workflows for a task)
 */

const express = require('express');
const router = express.Router();
const { query } = require('../../db');
const { authenticateToken } = require('../../middleware/auth');

// Get workflows related to a task
router.get('/:id/workflows', authenticateToken, async (req, res) => {
    try {
        const taskId = req.params.id;

        // Query workflow_requests where form_data contains this task_id
        const workflows = await query(`
      SELECT wr.*, 
             wt.name as template_name, 
             wt.type as template_type,
             u.real_name as applicant_name
      FROM workflow_requests wr
      JOIN workflow_templates wt ON wr.template_id = wt.id
      JOIN users u ON wr.applicant_id = u.id
      WHERE wr.form_data::jsonb->>'task_id' = $1
      ORDER BY wr.created_at DESC
      LIMIT 10
    `, [taskId]);

        res.json({ data: workflows });
    } catch (error) {
        console.error('Get task workflows error:', error);
        res.status(500).json({ error: 'Failed to get task workflows' });
    }
});

module.exports = router;
