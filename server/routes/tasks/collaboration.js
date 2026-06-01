/**
 * Tasks Module - Collaboration & Approval
 * Handles: GET /collaborations/pending, GET /:id/collaborators, POST /:id/collaborators, POST /collaborations/:collabId/approve
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../../db');
const { authenticateToken } = require('../../middleware/auth');
const { addTaskLog } = require('./comments');

// Get pending collaborations (for managers)
router.get('/collaborations/pending', authenticateToken, async (req, res) => {
    try {
        const managedDepts = await query(`SELECT id FROM departments WHERE manager_id = $1`, [req.user.id]);
        const deptIds = managedDepts.map(d => d.id);

        if (deptIds.length === 0 && req.user.role !== 'admin') {
            return res.json({ data: [] });
        }

        const params = ['pending'];
        let whereSQL = "tc.status = $1";

        if (req.user.role !== 'admin') {
            const deptPlaceholders = deptIds.map((_, i) => `$${i + 2}`).join(',');
            params.push(...deptIds);
            whereSQL += ` AND (
        (tc.requester_dept_id IN (${deptPlaceholders}) AND (tc.requester_dept_approved IS FALSE OR tc.requester_dept_approved IS NULL))
        OR
        (tc.department_id IN (${deptPlaceholders}) AND (tc.collaborator_dept_approved IS FALSE OR tc.collaborator_dept_approved IS NULL))
      )`;
        }

        const pending = await query(`
      SELECT tc.*, t.title as task_title,
        u.real_name as collaborator_name, u.avatar,
        c.real_name as created_by_name,
        d.name as department_name,
        rd.name as requester_dept_name
      FROM task_collaborations tc
      LEFT JOIN tasks t ON tc.task_id = t.id
      LEFT JOIN users u ON tc.collaborator_id = u.id
      LEFT JOIN users c ON tc.created_by = c.id
      LEFT JOIN departments d ON tc.department_id = d.id
      LEFT JOIN departments rd ON tc.requester_dept_id = rd.id
      WHERE ${whereSQL}
      ORDER BY tc.created_at DESC
    `, params);

        res.json({ data: pending });
    } catch (error) {
        console.error('Get pending collaborations error:', error);
        res.status(500).json({ error: 'Failed to get pending collaborations' });
    }
});

// Get task collaborators
router.get('/:id/collaborators', authenticateToken, async (req, res) => {
    try {
        const collaborators = await query(`
      SELECT tc.*, u.real_name as collaborator_name, u.avatar,
        d.name as department_name, a.real_name as approved_by_name
      FROM task_collaborations tc
      LEFT JOIN users u ON tc.collaborator_id = u.id
      LEFT JOIN departments d ON tc.department_id = d.id
      LEFT JOIN users a ON tc.approved_by = a.id
      WHERE tc.task_id = $1
      ORDER BY tc.created_at DESC
    `, [req.params.id]);
        res.json({ data: collaborators });
    } catch (error) {
        res.status(500).json({ error: 'Failed to get collaborators' });
    }
});

// Request collaboration (requires department manager approval)
router.post('/:id/collaborators', authenticateToken, async (req, res) => {
    try {
        const { collaborator_id, reason } = req.body;
        if (!collaborator_id) {
            return res.status(400).json({ error: '请选择协作人' });
        }

        const collaborator = await queryOne(`
      SELECT u.id, u.real_name, u.department_id, d.manager_id
      FROM users u
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE u.id = $1
    `, [collaborator_id]);

        if (!collaborator) {
            return res.status(404).json({ error: '协作人不存在' });
        }

        // Check if request already exists
        const existing = await queryOne(`
      SELECT id FROM task_collaborations 
      WHERE task_id = $1 AND collaborator_id = $2 AND status IN ('pending', 'pending_approval')
    `, [req.params.id, collaborator_id]);

        if (existing) {
            return res.status(400).json({ error: '该协作申请已存在，待审批中' });
        }

        const requesterDeptId = req.user.department_id;
        const collaboratorDeptId = collaborator.department_id;
        const isCrossDept = requesterDeptId !== collaboratorDeptId;

        const requesterDeptMgr = await queryOne('SELECT manager_id FROM departments WHERE id = $1', [requesterDeptId]);
        const collaboratorDeptMgr = await queryOne('SELECT manager_id FROM departments WHERE id = $1', [collaboratorDeptId]);

        const reqMgrId = requesterDeptMgr?.manager_id;
        const collabMgrId = collaboratorDeptMgr?.manager_id;
        const isAdmin = req.user.role === 'admin' || req.user.role === 'superadmin';

        let reqApproved = (req.user.id === reqMgrId) || isAdmin || !reqMgrId;
        let collabApproved = !isCrossDept || isAdmin || !collabMgrId;

        let status = 'pending';
        if (reqApproved && collabApproved) {
            status = 'approved';
        }

        const id = uuidv4();
        await run(`
      INSERT INTO task_collaborations(
        id, task_id, collaborator_id, department_id, reason, created_by, status,
        requester_dept_id, requester_dept_approved, requester_dept_approver, requester_dept_approved_at,
        collaborator_dept_approved, collaborator_dept_approver, collaborator_dept_approved_at
      )
      VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
    `, [
            id, req.params.id, collaborator_id, collaboratorDeptId, reason || '', req.user.id, status,
            requesterDeptId,
            reqApproved, reqApproved ? req.user.id : null, reqApproved ? new Date() : null,
            collabApproved, collabApproved ? req.user.id : null, collabApproved ? new Date() : null
        ]);

        await addTaskLog(req.params.id, req.user.id, 'collaboration_requested', null, collaborator.real_name);

        let message = '协作申请已通过';
        if (status !== 'approved') {
            if (!reqApproved && !collabApproved) message = '需双方部门主管审批';
            else if (!reqApproved) message = '需本部门主管审批';
            else if (!collabApproved) message = '需协作部门主管审批';
        }

        res.status(201).json({
            success: true,
            message,
            needs_approval: status !== 'approved'
        });
    } catch (error) {
        console.error('Add collaborator error:', error);
        res.status(500).json({ error: 'Failed to add collaborator' });
    }
});

// Approve collaboration request
router.post('/collaborations/:collabId/approve', authenticateToken, async (req, res) => {
    try {
        const { approved, reason } = req.body;
        const userId = req.user.id;

        const collab = await queryOne(`
      SELECT tc.*, 
             rd.manager_id as requester_manager_id,
             cd.manager_id as collaborator_manager_id
      FROM task_collaborations tc
      LEFT JOIN departments rd ON tc.requester_dept_id = rd.id
      LEFT JOIN departments cd ON tc.department_id = cd.id
      WHERE tc.id = $1
    `, [req.params.collabId]);

        if (!collab) {
            return res.status(404).json({ error: '协作申请不存在' });
        }

        const isAdmin = req.user.role === 'admin' || req.user.role === 'superadmin';
        const isRequesterMgr = collab.requester_manager_id === userId;
        const isCollabMgr = collab.collaborator_manager_id === userId;

        if (!isAdmin && !isRequesterMgr && !isCollabMgr) {
            return res.status(403).json({ error: '无权审批此申请' });
        }

        if (!approved) {
            await run('UPDATE task_collaborations SET status = $1, reject_reason = $2 WHERE id = $3',
                ['rejected', reason || '', req.params.collabId]);
            await addTaskLog(collab.task_id, userId, 'collaboration_rejected', null, reason || '');
            return res.json({ success: true, message: '协作申请已拒绝' });
        }

        // Update approval status
        const updates = [];
        const params = [];

        if (isRequesterMgr || isAdmin) {
            params.push(userId, new Date());
            updates.push(`requester_dept_approved = true`);
            updates.push(`requester_dept_approver = $${params.length - 1}`);
            updates.push(`requester_dept_approved_at = $${params.length}`);
        }

        if (isCollabMgr || isAdmin) {
            params.push(userId, new Date());
            updates.push(`collaborator_dept_approved = true`);
            updates.push(`collaborator_dept_approver = $${params.length - 1}`);
            updates.push(`collaborator_dept_approved_at = $${params.length}`);
        }

        params.push(req.params.collabId);
        await run(`UPDATE task_collaborations SET ${updates.join(', ')} WHERE id = $${params.length}`, params);

        // Check if fully approved
        const updated = await queryOne('SELECT requester_dept_approved, collaborator_dept_approved FROM task_collaborations WHERE id = $1', [req.params.collabId]);

        if (updated.requester_dept_approved && updated.collaborator_dept_approved) {
            await run('UPDATE task_collaborations SET status = $1, approved_by = $2, approved_at = CURRENT_TIMESTAMP WHERE id = $3',
                ['approved', userId, req.params.collabId]);
            await addTaskLog(collab.task_id, userId, 'collaboration_approved', null, '');
        }

        res.json({ success: true, message: '审批成功' });
    } catch (error) {
        console.error('Approve collaboration error:', error);
        res.status(500).json({ error: 'Failed to approve collaboration' });
    }
});

// Remove collaborator
router.delete('/:id/collaborators/:collabId', authenticateToken, async (req, res) => {
    try {
        const collab = await queryOne('SELECT * FROM task_collaborations WHERE id = $1', [req.params.collabId]);
        if (!collab) {
            return res.status(404).json({ error: 'Collaboration not found' });
        }

        const task = await queryOne('SELECT creator_id FROM tasks WHERE id = $1', [req.params.id]);
        const isAdmin = req.user.role === 'admin' || req.user.role === 'superadmin';
        const isCreator = task?.creator_id === req.user.id;
        const isRequester = collab.created_by === req.user.id;

        if (!isAdmin && !isCreator && !isRequester) {
            return res.status(403).json({ error: '无权移除此协作者' });
        }

        await run('DELETE FROM task_collaborations WHERE id = $1', [req.params.collabId]);
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to remove collaborator' });
    }
});

module.exports = router;
