/**
 * Tasks Module - Progress & Review
 * Handles: PUT /:id/progress, POST /:id/submit, POST /:id/review, GET /:id/progress-nodes
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../../db');
const { authenticateToken } = require('../../middleware/auth');
const { addTaskLog } = require('./comments');
const { taskUpload } = require('./attachments');
const eventBus = require('../../services/eventBus');

// Helper: Sync parent progress
const syncParentProgress = async (parentId) => {
    if (!parentId) return;
    try {
        console.log(`[Tasks] Syncing parent progress for: ${parentId}`);
        // Calculate average progress and completion count
        const stats = await queryOne(`
            SELECT 
                COUNT(*) as total,
                SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_count,
                AVG(COALESCE(progress, 0)) as avg_progress
            FROM tasks WHERE parent_id = $1
        `, [parentId]);

        if (stats && stats.total > 0) {
            const newProgress = Math.round(stats.avg_progress || 0);

            // Get current parent status to avoid unnecessary or illegal transitions
            const currentParent = await queryOne('SELECT status FROM tasks WHERE id = $1', [parentId]);
            if (!currentParent) return;

            // If parent is already 'completed' or 'submitted' (waiting for review), 
            // we only update progress but keep the status unless it drops below 100
            let newStatus = currentParent.status;

            if (newProgress === 100 && parseInt(stats.completed_count) === parseInt(stats.total)) {
                // If it was in progress, move to submitted
                if (currentParent.status === 'in_progress' || currentParent.status === 'pending') {
                    newStatus = 'submitted';
                }
            } else if (newProgress < 100) {
                // If it drops, force back to in_progress/pending
                if (currentParent.status === 'submitted' || currentParent.status === 'completed') {
                    newStatus = 'in_progress';
                } else if (newProgress === 0) {
                    newStatus = 'pending';
                } else {
                    newStatus = 'in_progress';
                }
            } else if (newProgress === 0) {
                newStatus = 'pending';
            }

            await run(`
                UPDATE tasks 
                SET progress = $1, 
                    status = $2, 
                    updated_at = CURRENT_TIMESTAMP, 
                    completed_at = CASE WHEN $2 = 'completed' THEN CURRENT_TIMESTAMP ELSE NULL END
                WHERE id = $3
            `, [newProgress, newStatus, parentId]);

            console.log(`[Tasks] Updated parent ${parentId} to ${newProgress}% (${newStatus})`);

            // Recursive sync for multi-level tasks
            const parent = await queryOne('SELECT parent_id FROM tasks WHERE id = $1', [parentId]);
            if (parent?.parent_id) await syncParentProgress(parent.parent_id);
        }
    } catch (e) {
        console.error('[Tasks] Sync parent progress error:', e);
    }
};


// Helper: Determine acceptor based on assignee's position
const determineAcceptor = async (taskAssigneeId) => {
    if (!taskAssigneeId) return null;
    try {
        const assignee = await queryOne('SELECT id, position, department_id FROM users WHERE id = $1', [taskAssigneeId]);
        if (!assignee) return null;

        let targetRole = null;
        let targetDeptId = null;

        // Rule 1: Staff -> Dept Head (Ministry)
        if (assignee.position === '工作人员') {
            targetRole = '部长';
            targetDeptId = assignee.department_id;
        }
        // Rule 2: Dept Head -> General Manager
        else if (assignee.position === '部长' || assignee.position === '部门负责人') {
            targetRole = '总经理';
        } else {
            return null; // No rule matches
        }

        let acceptor = null;
        if (targetRole === '部长' && targetDeptId) {
            acceptor = await queryOne('SELECT id, real_name FROM users WHERE position = $1 AND department_id = $2', [targetRole, targetDeptId]);
        } else if (targetRole === '总经理') {
            acceptor = await queryOne('SELECT id, real_name FROM users WHERE position = $1', [targetRole]);
        }

        return acceptor;
    } catch (error) {
        console.error('Determine acceptor error:', error);
        return null;
    }
};

// Export for use in other route files
module.exports.syncParentProgress = syncParentProgress;


// Update task progress (supports stage attachment upload + 100% auto-submit)
router.put('/:id/progress', authenticateToken, taskUpload.array('files', 5), async (req, res) => {
    try {
        const { progress, work_hours, note } = req.body;
        const progressValue = parseInt(progress) || 0;
        console.log('[Tasks] PUT /:id/progress called, body:', req.body, 'files:', req.files?.length || 0, 'taskId:', req.params.id);

        const task = await queryOne('SELECT id, title, progress, work_hours, creator_id, assignee_id, status, parent_id FROM tasks WHERE id = $1', [req.params.id]);
        if (!task) return res.status(404).json({ error: 'Task not found' });

        if (task.status === 'submitted' || task.status === 'completed') {
            return res.status(400).json({ error: '任务已提交或已完成，无法更新进度' });
        }

        // Security Guard: Check if user is participant (creator/assignee) or admin
        const userId = req.user.id;
        const isAdmin = req.user.role === 'admin' || req.user.role === 'superadmin';
        const isOwner = (task.creator_id === userId) || (task.assignee_id === userId) || isAdmin;

        if (!isOwner) {
            return res.status(403).json({ error: '仅任务负责人或创建者有权更新进度' });
        }

        // Check if task has subtasks - if so, manual progress update is restricted
        const subtaskCount = await queryOne('SELECT COUNT(*) as count FROM tasks WHERE parent_id = $1', [req.params.id]);
        const hasSubtasks = parseInt(subtaskCount.count) > 0;

        if (hasSubtasks) {
            // Force recalculation if somehow progress was sent
            await syncParentProgress(req.params.id);
            return res.status(400).json({
                error: '该任务包含子任务，进度将根据子任务自动计算，无法手动修改',
                hasSubtasks: true
            });
        }

        let updates = [];
        const params = [];
        const finalProgress = Math.min(100, Math.max(0, progressValue));

        updates.push(`progress = $${params.length + 1}`);
        params.push(finalProgress);

        if (work_hours !== undefined) {
            updates.push(`work_hours = $${params.length + 1}`);
            params.push(work_hours);
        }

        const isFinalSubmit = finalProgress === 100;
        let assignedAcceptor = null;

        if (isFinalSubmit) {
            updates.push(`status = 'submitted'`);
            updates.push(`result = $${params.length + 1}`);
            params.push(note || '任务已完成');

            // Auto-assign acceptor
            assignedAcceptor = await determineAcceptor(task.assignee_id);
            if (assignedAcceptor) {
                updates.push(`acceptor_id = $${params.length + 1}`);
                params.push(assignedAcceptor.id);
            }
        }

        updates.push('updated_at = CURRENT_TIMESTAMP');
        params.push(req.params.id);

        await run(`UPDATE tasks SET ${updates.join(', ')} WHERE id = $${params.length}`, params);

        if (task.parent_id) {
            await syncParentProgress(task.parent_id);
        }

        // Add progress node
        let nodeId = null;
        if (note?.trim()) {
            nodeId = uuidv4();
            const nodeContent = isFinalSubmit ? `[最终成果] ${note}` : `[进度${finalProgress}%] ${note}`;
            await run(`INSERT INTO task_progress_nodes(id, task_id, content, created_by) VALUES($1, $2, $3, $4)`,
                [nodeId, req.params.id, nodeContent, req.user.id]);
        }

        // Handle stage attachments
        if (req.files && req.files.length > 0) {
            for (const file of req.files) {
                const attachId = uuidv4();
                const fileName = Buffer.from(file.originalname, 'latin1').toString('utf8');
                await run(`INSERT INTO task_attachments(id, task_id, file_name, file_path, file_size, file_type, uploaded_by, progress_node_id, stage_type) VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
                    [attachId, req.params.id, fileName, file.path, file.size, file.mimetype, req.user.id, nodeId, isFinalSubmit ? 'final' : 'stage']);
            }
        }

        if (isFinalSubmit) {
            await addTaskLog(req.params.id, req.user.id, 'submitted', `${task.progress || 0}%`, `100% - ${(note || '').substring(0, 50)}`);

            eventBus.publish('TASK_SUBMITTED', {
                taskId: req.params.id,
                userId: req.user.id,
                title: task?.title || 'Unknown Task',
                result: note || '任务已完成',
                creatorId: task?.creator_id
            });

            if (task.creator_id && task.creator_id !== req.user.id) {
                // Notify Creator
                const submitterName = req.user.real_name || req.user.username || '执行者';
                await run(`
                  INSERT INTO notifications(id, user_id, type, title, content, data, created_at)
                  VALUES($1, $2, 'task_submitted', $3, $4, $5, CURRENT_TIMESTAMP)
                `, [uuidv4(), task.creator_id, '✅ 任务待验收', `${submitterName} 提交了任务「${task.title}」的最终成果，请验收`, JSON.stringify({ task_id: req.params.id, task_title: task.title, link: `/tasks/${req.params.id}` })]);
            }

            if (assignedAcceptor && assignedAcceptor.id !== task.creator_id && assignedAcceptor.id !== req.user.id) {
                // Notify Assigned Acceptor
                const submitterName = req.user.real_name || req.user.username || '执行者';
                await run(`
                  INSERT INTO notifications(id, user_id, type, title, content, data, created_at)
                  VALUES($1, $2, 'task_submitted', $3, $4, $5, CURRENT_TIMESTAMP)
                `, [uuidv4(), assignedAcceptor.id, '✅ 任务待验收', `${submitterName} 提交了任务「${task.title}」的最终成果，需由您验收`, JSON.stringify({ task_id: req.params.id, task_title: task.title, link: `/tasks/${req.params.id}` })]);
            }

            const message = assignedAcceptor
                ? `最终成果已提交，已自动指定验收人：${assignedAcceptor.real_name}`
                : '最终成果已提交，等待验收';
            res.json({ success: true, message, submitted: true });
        } else {
            await addTaskLog(req.params.id, req.user.id, 'progress_updated', `${task.progress || 0}%`, `${finalProgress}%`);
            res.json({ success: true, progress: finalProgress });
        }
    } catch (error) {
        console.error('Update progress error:', error);
        res.status(500).json({ error: 'Failed to update progress' });
    }
});

// Submit task
router.post('/:id/submit', authenticateToken, async (req, res) => {
    try {
        const { result } = req.body;
        const task = await queryOne('SELECT * FROM tasks WHERE id = $1', [req.params.id]);
        if (!task) return res.status(404).json({ error: 'Task not found' });

        // Auto-assign acceptor
        const assignedAcceptor = await determineAcceptor(task.assignee_id);
        let sql = 'UPDATE tasks SET status = $1, result = $2, progress = 100, updated_at = CURRENT_TIMESTAMP';
        const params = ['submitted', result || '', req.params.id];

        if (assignedAcceptor) {
            sql += `, acceptor_id = $${params.length + 1}`;
            params.push(assignedAcceptor.id);
        }

        sql += ` WHERE id = $${params.length - (assignedAcceptor ? 1 : 0)}`; // Correct placeholder index logic is messy, simplifying...

        // Re-write query construction
        const updateFields = [`status = $1`, `result = $2`, `progress = 100`, `updated_at = CURRENT_TIMESTAMP`];
        const updateParams = ['submitted', result || ''];

        if (assignedAcceptor) {
            updateFields.push(`acceptor_id = $${updateParams.length + 1}`);
            updateParams.push(assignedAcceptor.id);
        }

        updateParams.push(req.params.id);
        await run(`UPDATE tasks SET ${updateFields.join(', ')} WHERE id = $${updateParams.length}`, updateParams);

        await addTaskLog(req.params.id, req.user.id, 'submitted', null, (result || '').substring(0, 100));

        eventBus.publish('TASK_SUBMITTED', {
            taskId: req.params.id,
            userId: req.user.id,
            title: task.title,
            result: result || '',
            creatorId: task.creator_id
        });

        res.json({ success: true, message: 'Task submitted' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to submit task' });
    }
});

// Review task
router.post('/:id/review', authenticateToken, async (req, res) => {
    try {
        const { approved, feedback } = req.body;
        const task = await queryOne('SELECT * FROM tasks WHERE id = $1', [req.params.id]);
        if (!task) return res.status(404).json({ error: 'Task not found' });

        // Check permissions: Creator OR Admin OR Assigned Acceptor
        const isAcceptor = task.acceptor_id === req.user.id;
        const isCreator = task.creator_id === req.user.id;
        const isAdmin = req.user.role === 'admin' || req.user.role === 'superadmin';

        if (!isCreator && !isAdmin && !isAcceptor) {
            return res.status(403).json({ error: '您无权验收此任务' });
        }

        const newStatus = approved ? 'completed' : 'in_progress';
        const newProgress = approved ? 100 : 80;

        await run(`
      UPDATE tasks 
      SET status = $1, progress = $2, review_feedback = $3, 
          reviewed_by = $4, reviewed_at = CURRENT_TIMESTAMP,
          completed_at = CASE WHEN $1 = 'completed' THEN CURRENT_TIMESTAMP ELSE NULL END,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $5
    `, [newStatus, newProgress, feedback || '', req.user.id, req.params.id]);

        await addTaskLog(req.params.id, req.user.id, 'reviewed', null, approved ? '通过' : `退回: ${feedback}`);

        // Notify assignee
        if (task.assignee_id && task.assignee_id !== req.user.id) {
            const reviewerName = req.user.real_name || req.user.username || '审核人';
            await run(`
        INSERT INTO notifications(id, user_id, type, title, content, data, created_at)
        VALUES($1, $2, 'task_reviewed', $3, $4, $5, CURRENT_TIMESTAMP)
      `, [
                uuidv4(),
                task.assignee_id,
                approved ? '✅ 任务验收通过' : '🔄 任务需返工',
                `${reviewerName} ${approved ? '验收通过了' : '退回了'}任务「${task.title}」${feedback ? ': ' + feedback : ''}`,
                JSON.stringify({ task_id: req.params.id, approved, link: `/tasks/${req.params.id}` })
            ]);
        }

        res.json({ success: true, approved, newStatus });
    } catch (error) {
        console.error('Review task error:', error);
        res.status(500).json({ error: 'Failed to review task' });
    }
});

// Get task progress nodes
router.get('/:id/progress-nodes', authenticateToken, async (req, res) => {
    try {
        const nodes = await query(`
      SELECT tpn.*, u.real_name as created_by_name, u.avatar as created_by_avatar
      FROM task_progress_nodes tpn
      LEFT JOIN users u ON tpn.created_by = u.id
      WHERE tpn.task_id = $1
      ORDER BY tpn.created_at ASC
    `, [req.params.id]);
        res.json({ data: nodes });
    } catch (error) {
        res.status(500).json({ error: 'Failed to get progress nodes' });
    }
});

// Add task progress node
router.post('/:id/progress-nodes', authenticateToken, async (req, res) => {
    try {
        const { content } = req.body;
        if (!content?.trim()) {
            return res.status(400).json({ error: 'Content required' });
        }
        const id = uuidv4();
        await run(`INSERT INTO task_progress_nodes(id, task_id, content, created_by) VALUES($1, $2, $3, $4)`,
            [id, req.params.id, content, req.user.id]);
        await addTaskLog(req.params.id, req.user.id, 'progress_node_added', null, content.substring(0, 100));
        res.status(201).json({ id, content, success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to add progress node' });
    }
});

module.exports = router;
module.exports.syncParentProgress = syncParentProgress;
