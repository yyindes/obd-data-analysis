const eventBus = require('../eventBus');
const { query, run } = require('../../db');
const { v4: uuidv4 } = require('uuid');

const workflowService = require('../workflowService');
const financeService = require('../financeService'); // Finance Service
const hrService = require('../hrService'); // HR Service

/**
 * Workflow Listener
 * Reacts to system events to trigger workflow actions.
 */
class WorkflowListener {
    constructor() {
        this.setupListeners();
        console.log('✅ WorkflowListener Initialized');
    }

    setupListeners() {
        // Listen for Task Completion/Submission
        eventBus.on('TASK_UPDATED', this.handleTaskUpdate.bind(this));
        eventBus.on('TASK_SUBMITTED', this.handleTaskSubmitted.bind(this));
        eventBus.on('WORKFLOW_UPDATED', this.handleWorkflowUpdated.bind(this));

        // New: Task Creation Approval (urgent/major tasks)
        eventBus.on('TASK_CREATED', this.handleTaskCreated.bind(this));

        // New: Governance Listeners
        eventBus.on('PROJECT_STATUS_CHANGED', this.handleProjectStatusChange.bind(this));
        eventBus.on('MILESTONE_COMPLETED', this.handleMilestoneCompleted.bind(this));
    }

    /**
     * Handle task creation - trigger approval for urgent/major tasks
     */
    async handleTaskCreated(data) {
        const { taskId, title, description, estimatedHours, userId, isProjectTask, priority } = data;

        // Skip project tasks (they have their own approval flow)
        if (isProjectTask) return;

        try {
            // Differentiated approval logic
            let templateId = null;
            let reason = '';

            if (priority === 'urgent') {
                templateId = 'tpl_urgent_task';
                reason = '紧急任务需审批';
            } else if (estimatedHours && estimatedHours >= 40) {
                templateId = 'tpl_major_task';
                reason = '预估工时超过40小时，需审批';
            }

            if (!templateId) {
                // Normal task, no approval needed
                return;
            }

            console.log(`[WorkflowListener] Task ${taskId} requires approval (${reason})`);

            // Check template exists
            const template = await queryOne('SELECT * FROM workflow_templates WHERE id = $1', [templateId]);
            if (!template) {
                console.warn(`[WorkflowListener] Template ${templateId} not found, skipping approval`);
                return;
            }

            // Get user info for approver resolution
            const user = await queryOne('SELECT id, department_id FROM users WHERE id = $1', [userId]);
            const deptManager = await queryOne('SELECT manager_id FROM departments WHERE id = $1', [user?.department_id]);

            // Create workflow request
            const requestId = uuidv4();
            const formData = {
                task_id: taskId,
                task_title: title,
                task_description: description || '',
                estimated_hours: estimatedHours || 0,
                urgency_reason: priority === 'urgent' ? '紧急任务' : '大型任务',
                resource_requirements: ''
            };

            await run(
                'INSERT INTO workflow_requests (id, template_id, applicant_id, title, form_data, status, current_step_id) VALUES ($1, $2, $3, $4, $5, $6, $7)',
                [requestId, templateId, userId, `[任务审批] ${title}`, JSON.stringify(formData), 'pending', 'step_1']
            );

            // Assign to department manager or admin
            let approverId = deptManager?.manager_id;
            if (!approverId) {
                const admin = await queryOne(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`);
                approverId = admin?.id;
            }

            if (approverId) {
                await run(
                    'INSERT INTO workflow_approvals (id, request_id, step_id, approver_id, status) VALUES ($1, $2, $3, $4, $5)',
                    [uuidv4(), requestId, 'step_1', approverId, 'pending']
                );
                await this.sendNotification(approverId, 'workflow_pending', '任务创建审批', `${reason}：${title}`, requestId);
            }

            // Update task status to pending_approval (optional)
            await run('UPDATE tasks SET status = $1 WHERE id = $2', ['pending_approval', taskId]);

            console.log(`[WorkflowListener] Created approval workflow ${requestId} for task ${taskId}`);

        } catch (error) {
            console.error('[WorkflowListener] Error handling task creation:', error);
        }
    }

    async handleProjectStatusChange(data) {
        const { projectId, oldStatus, newStatus, userId, project } = data;
        console.log(`[WorkflowListener] Project ${projectId} changed status: ${oldStatus} -> ${newStatus}`);

        // Example: If project becomes in_progress, notify or trigger specialized workflow
        // In the future, we could trigger tpl_project_launch
    }

    async handleMilestoneCompleted(data) {
        const { projectId, milestoneId, userId, milestone } = data;
        console.log(`[WorkflowListener] Milestone ${milestoneId} completed. Triggering audit workflow...`);

        const TPL_ID = 'tpl_milestone_audit';

        try {
            // Check if template exists, if not, create a virtual one or use a generic one
            const template = await queryOne('SELECT * FROM workflow_templates WHERE id = $1', [TPL_ID]);
            if (!template) {
                console.warn(`[WorkflowListener] Template ${TPL_ID} not found. Skipping auto-workflow.`);
                return;
            }

            const formData = {
                project_id: projectId,
                milestone_id: milestoneId,
                milestone_name: milestone.name,
                deliverables: milestone.deliverables
            };

            const requestId = uuidv4();
            await run(
                'INSERT INTO workflow_requests (id, template_id, applicant_id, title, form_data, status, current_step_id) VALUES ($1, $2, $3, $4, $5, $6, $7)',
                [
                    requestId,
                    TPL_ID,
                    userId,
                    `[里程碑审计] ${milestone.name}`,
                    JSON.stringify(formData),
                    'pending',
                    'step_1'
                ]
            );

            // Notify Manager
            const projectData = await queryOne('SELECT manager_id FROM projects WHERE id = $1', [projectId]);
            const approverId = projectData?.manager_id;

            if (approverId) {
                await run(
                    'INSERT INTO workflow_approvals (id, request_id, step_id, approver_id, status) VALUES ($1, $2, $3, $4, $5)',
                    [uuidv4(), requestId, 'step_1', approverId, 'pending']
                );
                await this.sendNotification(approverId, 'workflow_pending', '项目周年结项审计', `请审计里程碑成果：${milestone.name}`, requestId);
            }

        } catch (error) {
            console.error('[WorkflowListener] Error handling milestone completion:', error);
        }
    }

    async handleWorkflowUpdated(data) {
        console.log(`[WorkflowListener] Workflow ${data.id} updated to ${data.status}`);

        // 1. Task Fusion Logic (Delegate)
        try {
            const requestStub = {
                id: data.id,
                status: data.status,
                form_data: data.formData,
                applicant_id: data.applicantId,
                template_id: data.templateId
            };

            await workflowService.handleTaskWorkflowResult(requestStub);
        } catch (error) {
            console.error('[WorkflowListener] Error delegating to workflowService:', error);
        }

        // 2. Finance Fusion Logic
        // Only trigger if APPROVED
        if (data.status === 'approved') {
            try {
                // Determine Type based on Template ID or Name
                // We passed templateId in event
                const { templateId, formData, applicantId } = data;

                // Parse formData if needed (It comes as object from Engine event usually, but safety check)
                const dataObj = typeof formData === 'string' ? JSON.parse(formData) : formData;

                if (templateId === 'tpl-asset-purchase') {
                    console.log('[WorkflowListener] Creating Asset from Approved Workflow');
                    const assetId = await financeService.createAsset(dataObj, applicantId);
                    console.log(`[WorkflowListener] Asset created: ${assetId}`);
                }
                else if (templateId === 'tpl-expense-reimbursement') {
                    console.log('[WorkflowListener] Creating Expense from Approved Workflow');
                    const expenseId = await financeService.createExpense(dataObj, applicantId);
                    console.log(`[WorkflowListener] Expense created: ${expenseId}`);
                }
                else if (templateId === 'tpl-personnel-change') {
                    console.log('[WorkflowListener] Processing Personnel Change');

                    const targetUserId = dataObj.target_user_id;
                    const changeType = dataObj.change_type;

                    // Construct Profile Update Data
                    const updateData = {};

                    if (dataObj.new_department_id) updateData.department_id = dataObj.new_department_id;
                    if (dataObj.new_position) updateData.position = dataObj.new_position;
                    // if (dataObj.new_salary_level) updateData.salary_level = dataObj.new_salary_level; 

                    if (changeType === 'resignation') {
                        updateData.status = 'resigned';
                        updateData.leave_date = dataObj.effective_date;
                        updateData.leave_reason = dataObj.reason;
                    }

                    if (targetUserId) {
                        await hrService.updateEmployeeProfile(targetUserId, updateData);
                        console.log(`[WorkflowListener] Employee ${targetUserId} updated.`);
                    }
                }

            } catch (error) {
                console.error('[WorkflowListener] Error handling Finance Workflow:', error);
            }
        }
    }

    async addTaskLog(taskId, userId, action, oldValue, newValue) {
        try {
            await run(
                `INSERT INTO task_logs(id, task_id, user_id, action, old_value, new_value) VALUES($1, $2, $3, $4, $5, $6)`,
                [uuidv4(), taskId, userId, action, oldValue, newValue]
            );
        } catch (e) { console.error('Log error', e); }
    }

    async handleTaskUpdate(data) {
        const { taskId, oldStatus, newStatus, userId } = data;

        // Logic: If task is completed -> Check if it needs review -> Auto-create workflow request
        if (newStatus === 'completed' && oldStatus !== 'completed') {
            try {
                console.log(`[WorkflowListener] Task ${taskId} completed. Checking triggers...`);

                // 1. Check if task requires review (Mocking logic or checking flag)
                // For now, let's assume all Project Tasks (source=project) might need a log entry, 
                // or specifically if the task has a 'review_required' tag/flag (to be implemented).

                // Example: Just log for now to prove connectivity
                // In real implementation, we would query `tasks` table for a config column.

                /* 
                const task = await queryOne('SELECT * FROM tasks WHERE id = $1', [taskId]);
                if (task.review_required) {
                   await this.createWorkflowRequest(task, userId);
                }
                */

            } catch (error) {
                console.error('[WorkflowListener] Error handling task update:', error);
            }
        }
    }

    async handleTaskSubmitted(data) {
        const { taskId, userId, title, result, creatorId } = data;
        const TPL_ID = 'tpl_task_acceptance';

        try {
            console.log(`[WorkflowListener] Task ${taskId} submitted. Auto-creating approval request...`);

            // 1. Get Template
            const template = await queryOne('SELECT * FROM workflow_templates WHERE id = $1', [TPL_ID]);
            if (!template) {
                console.error('[WorkflowListener] Template not found:', TPL_ID);
                return;
            }

            // 2. Prepare Form Data
            const formData = {
                task_summary: title,
                task_result: result,
                task_id: taskId
            };

            // 3. Create Request
            const requestId = uuidv4();
            await run(
                'INSERT INTO workflow_requests (id, template_id, applicant_id, title, form_data, status, current_step_id) VALUES ($1, $2, $3, $4, $5, $6, $7)',
                [
                    requestId,
                    TPL_ID,
                    userId,
                    `[验收] ${title}`,
                    JSON.stringify(formData),
                    'pending',
                    'step_1' // Initial Step
                ]
            );

            // 4. Create Initial Approval Item (for Creator)
            // If creator exists and is different from submitter, they are the approver.
            // If self-assigned task, maybe auto-approve or assign to dept manager?
            // For now, simplify: Approver = Task Creator (if exists), else Admin.
            let approverId = creatorId;
            if (!approverId || approverId === userId) {
                // Fallback: System Admin or Department Head (TODO)
                const admin = await queryOne(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`);
                approverId = admin?.id;
            }

            if (approverId) {
                await run(
                    'INSERT INTO workflow_approvals (id, request_id, step_id, approver_id, status) VALUES ($1, $2, $3, $4, $5)',
                    [uuidv4(), requestId, 'step_1', approverId, 'pending']
                );

                // Notify Approver
                await this.sendNotification(approverId, 'workflow_pending', '任务验收审批', `请验收任务成果：${title}`, requestId);
            }

            console.log(`[WorkflowListener] Auto-workflow ${requestId} created for task ${taskId}`);

        } catch (error) {
            console.error('[WorkflowListener] Error creating workflow:', error);
        }
    }

    async sendNotification(userId, type, title, content, workflowId) {
        try {
            await run(
                `INSERT INTO notifications (id, user_id, type, title, content, data, created_at)
               VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)`,
                [uuidv4(), userId, type, title, content, JSON.stringify({ workflow_id: workflowId })]
            );
        } catch (e) { console.error('Notify error', e); }
    }

    // Example method to create a workflow request
    async createWorkflowRequest(task, userId) {
        // ... insert into workflow_requests ...
    }
}

module.exports = new WorkflowListener();
