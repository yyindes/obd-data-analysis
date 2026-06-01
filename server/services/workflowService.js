const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../db');
const { getRedis } = require('../db/redis');
const eventBus = require('./eventBus');

// Cache Keys
const CACHE_KEY_TEMPLATES = 'workflow:templates:all';
const CACHE_TTL = 3600; // 1 hour

class WorkflowService {

    /**
     * Get all active workflow templates (Cached)
     */
    async getTemplates() {
        const redis = getRedis();
        if (redis) {
            try {
                const cached = await redis.get(CACHE_KEY_TEMPLATES);
                if (cached) {
                    return JSON.parse(cached);
                }
            } catch (e) {
                console.warn('[WorkflowService] Redis get error:', e.message);
            }
        }

        const templates = await query('SELECT id, name, type, description, steps, form_fields, category, icon, created_at FROM workflow_templates WHERE is_active = 1 ORDER BY created_at ASC');
        const result = (templates || []).map(t => ({
            ...t,
            steps: JSON.parse(t.steps || '[]'),
            form_fields: JSON.parse(t.form_fields || '[]')
        }));

        if (redis) {
            try {
                await redis.setex(CACHE_KEY_TEMPLATES, CACHE_TTL, JSON.stringify(result));
            } catch (e) {
                console.warn('[WorkflowService] Redis set error:', e.message);
            }
        }

        return result;
    }

    /**
     * Send system notification
     */
    async sendNotification(userId, type, title, content, workflowId) {
        try {
            const notificationId = uuidv4();
            await run(
                `INSERT INTO notifications (id, user_id, type, title, content, data, created_at)
                 VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)`,
                [notificationId, userId, type, title, content, JSON.stringify({ workflow_id: workflowId })]
            );
        } catch (error) {
            console.error('[WorkflowService] Notification error:', error);
        }
    }

    /**
     * Save request version history
     */
    async saveVersion(requestId, formData, userId) {
        try {
            const lastVersion = await queryOne('SELECT MAX(version_number) as max_v FROM workflow_request_versions WHERE request_id = $1', [requestId]);
            const versionNumber = (lastVersion?.max_v || 0) + 1;
            await run(
                'INSERT INTO workflow_request_versions (id, request_id, version_number, form_data, created_by) VALUES ($1, $2, $3, $4, $5)',
                [uuidv4(), requestId, versionNumber, JSON.stringify(formData), userId]
            );
            return versionNumber;
        } catch (error) {
            console.error('[WorkflowService] Save version error:', error);
            return null;
        }
    }

    /**
     * Clear Template Cache
     */
    async clearTemplateCache() {
        const redis = getRedis();
        if (redis) {
            await redis.del(CACHE_KEY_TEMPLATES);
        }
    }

    /**
     * Create Auto-Workflow for Task Acceptance
     */
    async createTaskAcceptanceWorkflow(task, user) {
        try {
            // 1. Get Template
            const template = await queryOne('SELECT * FROM workflow_templates WHERE type = $1', ['task_acceptance']);
            if (!template) {
                console.warn('[WorkflowService] Task Acceptance template not found. Skipping auto-workflow.');
                return null;
            }

            // 2. Prepare Form Data
            const formData = {
                task_id: task.id,
                task_title: task.title,
                deliverables: '任务已完成，请验收。',
                auto_generated: true
            };

            // 3. Create Workflow Request
            const requestId = uuidv4();
            const title = `任务验收: ${task.title}`;

            // Steps: Replace "CREATOR" with actual task creator ID
            let steps = JSON.parse(template.steps || '[]');
            steps = steps.map(step => {
                if (step.approver_id === 'CREATOR') {
                    return { ...step, approver_type: 'specific', approver_id: task.creator_id };
                }
                return step;
            });

            // Initial Current Step (First Step)
            const firstStep = steps[0];
            const currentStep = {
                step_id: firstStep.id,
                step_name: firstStep.name,
                approver_id: firstStep.approver_id, // Specific User (Creator)
                status: 'pending',
                started_at: new Date()
            };

            await run(`
                INSERT INTO workflow_requests (
                    id, template_id, applicant_id, title, status, current_step, 
                    steps, form_data, created_at, updated_at
                ) VALUES ($1, $2, $3, $4, 'pending', $5, $6, $7, NOW(), NOW())
            `, [
                requestId, template.id, user.id, title,
                JSON.stringify(currentStep),
                JSON.stringify(steps),
                JSON.stringify(formData)
            ]);

            // 4. Notify Approver
            await this.sendNotification(
                task.creator_id,
                'workflow_pending',
                '📋 任务验收待办',
                `${user.real_name || user.username} 请求验收任务: ${task.title}`,
                requestId
            );

            eventBus.publish('WORKFLOW_CREATED', {
                workflowId: requestId,
                title: title,
                applicantId: user.id,
                assigneeId: task.creator_id,
                type: 'task_acceptance'
            });

            return requestId;

        } catch (error) {
            console.error('[WorkflowService] Create Task Acceptance Error:', error);
            throw error;
        }
    }

    /**
     * Handle Workflow Completion Event
     * Called when a workflow is Approved or Rejected
     */
    async handleTaskWorkflowResult(request) {
        try {
            // Check if it's related to a task
            if (!request.form_data || !request.form_data.task_id) return;
            // Or check template type if passed, but checking form_data.task_id is reliable for this specific integ.

            // Re-fetch to be safe if request object is partial
            const fullReq = await queryOne('SELECT * FROM workflow_requests WHERE id = $1', [request.id]);
            if (!fullReq) return;

            const formData = JSON.parse(fullReq.form_data || '{}');
            const taskId = formData.task_id;

            if (!taskId) return;

            // Check Template Type (Double check to ensure we only intercept Acceptance workflows)
            const template = await queryOne('SELECT type FROM workflow_templates WHERE id = $1', [fullReq.template_id]);
            if (template?.type !== 'task_acceptance') {
                // But wait, what if user uses a generic workflow linked to a task manually?
                // Fusion logic: If workflow is APPROVED and linked to task, should we complete the task?
                // Strict Mode: Only 'task_acceptance'. 
                // Open Mode: Any workflow linked to task can complete it?
                // Let's stick to 'task_acceptance' for safety to avoid side effects.
                // Actually, let's allow "Manual Link" to also drive it if configured?
                // For now, Strict: task_acceptance types.
                if (template?.type !== 'task_acceptance') return;
            }

            if (fullReq.status === 'approved') {
                // Workflow Approved -> Complete Task
                await run('UPDATE tasks SET status = $1, completed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = $2', ['completed', taskId]);

                // Notify
                await this.sendNotification(
                    fullReq.applicant_id,
                    'task_completed',
                    '✅ 任务验收通过',
                    `您的任务 "${formData.task_title || '未命名'}" 已通过验收并标记为完成。`,
                    taskId // Link to task
                );

                eventBus.publish('TASK_UPDATED', { taskId, newStatus: 'completed', userId: 'system' });

            } else if (fullReq.status === 'rejected') {
                // Workflow Rejected -> Task In Progress (Return)
                await run('UPDATE tasks SET status = $1, completed_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = $2', ['in_progress', taskId]);

                // Notify
                await this.sendNotification(
                    fullReq.applicant_id,
                    'task_rejected',
                    '❌ 任务验收驳回',
                    `您的任务 "${formData.task_title || '未命名'}" 被驳回，请查看审批意见并继续处理。`,
                    taskId
                );

                eventBus.publish('TASK_UPDATED', { taskId, newStatus: 'in_progress', userId: 'system' });
            }

        } catch (error) {
            console.error('[WorkflowService] Handle Task Workflow Result Error:', error);
        }
    }
}

module.exports = new WorkflowService();
