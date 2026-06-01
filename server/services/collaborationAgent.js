const eventBus = require('./eventBus');
const { query, queryOne, run } = require('../db');
const { hybridSearch } = require('./rag');
const archiveService = require('./archiveService');

/**
 * CollaborationAgent - Background worker for semantic enrichment and governance
 */
class CollaborationAgent {
    constructor() {
        this.init();
    }

    init() {
        console.log('🤖 [CollaborationAgent] Initializing...');

        // Listen for new tasks to trigger semantic linking
        eventBus.on('TASK_CREATED', async (payload) => {
            await this.handleTaskCreated(payload);
        });

        // Listen for task updates to trigger progress-based dependency risk
        eventBus.on('TASK_UPDATED', async (payload) => {
            await this.handleTaskUpdated(payload);
        });

        // Phase 5: HR Transactional Bridge - After Approval Hook
        eventBus.on('WORKFLOW_APPROVED', async (payload) => {
            await this.handleWorkflowApproved(payload);
        });

        // Automated Archiving - After Task Submission Hook
        eventBus.on('TASK_SUBMITTED', async (payload) => {
            await this.handleTaskSubmitted(payload);
        });

        // Automated Archiving - Project Milestone Hook
        eventBus.on('MILESTONE_COMPLETED', async (payload) => {
            await this.handleMilestoneCompleted(payload);
        });
    }

    /**
     * Handle Workflow Approval: Transactional Integrations (Phase 5)
     */
    async handleWorkflowApproved(payload) {
        const { templateId, applicantId, formData, title } = payload;

        // 1. HR Leave Request Integration
        if (templateId === 'wf-leave' || title.includes('请假')) {
            await this.processLeaveDeduction(applicantId, formData);
            await this.processLeaveSchedule(applicantId, formData);
        }

        // 2. Finance Compliance Check (Logging/Execution)
        if (templateId === 'wf-payment') {
            console.log(`🤖 [CollaborationAgent] Payment workflow ${payload.id} approved. Logged for audit.`);
        }

        // 3. Asset Procurement Automation (Phase 8: Operational Closure)
        if (templateId === 'wf-asset-purchase' || title.includes('资产') || title.includes('采购')) {
            await this.processAssetProcurement(applicantId, formData, title);
        }

        // 4. Automated Archiving for Workflow Attachments
        await this.handleWorkflowArchiving(payload);
    }

    /**
     * Deduct leave balance from user profile
     */
    async processLeaveDeduction(userId, formData) {
        // ... existing implementation ...
        try {
            const days = parseFloat(formData.days || formData.duration || 0);
            const leaveType = formData.leave_type || 'annual';
            const leaveTypeMap = {
                '年休假': 'annual',
                '事假': 'personal',
                '病假': 'sick',
                '婚假': 'marriage',
                '产假': 'maternity',
                '丧假': 'bereavement'
            };
            const mappedType = leaveTypeMap[leaveType] || 'personal';

            if (days > 0) {
                console.log(`🤖 [CollaborationAgent] HR SYNC: Deducting ${days} days from user ${userId} (${mappedType})`);

                // Update user_profiles.leave_balance (JSONB)
                await run(`
                    UPDATE user_profiles 
                    SET leave_balance = jsonb_set(
                        COALESCE(leave_balance, '{"annual":10, "sick":10, "personal":10, "marriage":3, "maternity":98, "bereavement":3}'::jsonb), 
                        '{${mappedType}}', 
                        ((COALESCE(leave_balance->>'${mappedType}', '10')::numeric) - ${days})::text::jsonb
                    )
                    WHERE id = $1
                `, [userId]);
            }
        } catch (error) {
            console.error('🤖 [CollaborationAgent] Leave deduction failed:', error);
        }
    }

    /**
     * Create schedule record for approved leave
     */
    async processLeaveSchedule(userId, formData) {
        try {
            const { start_date, end_date, leave_type, reason } = formData;
            if (!start_date || !end_date) return;

            const scheduleId = require('uuid').v4();
            await run(`
                INSERT INTO schedules (id, creator_id, title, description, start_time, end_time, type, is_all_day)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            `, [
                scheduleId,
                userId,
                `[请假] ${leave_type || '请假'}`,
                `由请假审批通过自动同步: ${reason || ''}`,
                start_date,
                end_date,
                'leave',
                1
            ]);
            console.log(`🤖 [CollaborationAgent] Leave schedule created for user ${userId}`);
        } catch (e) {
            console.error('🤖 [CollaborationAgent] Leave schedule creation failed:', e);
        }
    }

    /**
     * Phase 8: Auto-Create Asset Record
     */
    async processAssetProcurement(userId, formData, title) {
        try {
            console.log('🤖 [CollaborationAgent] ASSET SYNC: Creating pending asset record...');

            // Map form data to asset fields (heuristic mapping)
            // Assuming form has: name, price, type, specifications
            const assetName = formData.name || formData.item_name || title;
            const price = parseFloat(formData.price || formData.amount || 0);
            const category = formData.category || 'general';

            await run(`
               INSERT INTO assets (id, name, code, category, status, purchase_date, price, user_id, description)
               VALUES ($1, $2, $3, $4, $5, CURRENT_DATE, $6, $7, $8)
            `, [
                require('uuid').v4(),
                assetName,
                'PENDING-' + Date.now().toString().slice(-6), // Temp code
                category,
                'pending_entry', // New status for "待入库"
                price,
                userId,
                '由工作流自动创建: ' + title
            ]);
            console.log('🤖 [CollaborationAgent] Asset created successfully.');
        } catch (e) {
            console.error('🤖 [CollaborationAgent] Asset creation failed:', e);
        }
    }


    /**
     * Handle task creation: Semantic Linking & Resource Gating
     */
    async handleTaskCreated(payload) {
        const { taskId, title, description, estimatedHours, isProjectTask, projectId } = payload;

        console.log(`🤖 [CollaborationAgent] Processing new task: ${title} (Hrs: ${estimatedHours})`);

        // 1. Semantic Knowledge Linking (RAG)
        await this.linkSemanticKnowledge(taskId, title, description, isProjectTask);

        // 2. Resource-Gated Workflow Trigger
        if (estimatedHours > 40) {
            await this.triggerResourceGating(payload);
        }
    }

    /**
     * Link relevant knowledge documents to the task based on its context
     */
    async linkSemanticKnowledge(taskId, title, description, isProjectTask) {
        try {
            const queryText = `${title} ${description || ''}`;
            const searchResults = await hybridSearch(queryText, 3);

            if (searchResults && searchResults.length > 0) {
                const linkedKnowledge = searchResults.map(r => ({
                    doc_id: r.doc_id,
                    title: r.chunk_text.substring(0, 50) + '...', // Simplified for preview
                    score: r.score
                }));

                const table = isProjectTask ? 'project_tasks' : 'tasks';
                await run(`UPDATE ${table} SET linked_knowledge = $1 WHERE id = $2`, [
                    JSON.stringify(linkedKnowledge),
                    taskId
                ]);

                console.log(`🤖 [CollaborationAgent] Linked ${linkedKnowledge.length} knowledge items to ${taskId}`);
            }
        } catch (error) {
            console.error('🤖 [CollaborationAgent] Semantic linking failed:', error);
        }
    }

    /**
     * Trigger a resource audit workflow for high-intensity tasks
     */
    async triggerResourceGating(payload) {
        const { taskId, title, estimatedHours, userId, isProjectTask } = payload;

        try {
            console.log(`🤖 [CollaborationAgent] RESOURCE AUDIT TRIGGERED for task: ${taskId}`);

            // Note: In a real implementation, we'd lookup the Department Manager or PM
            // For now, we update status to 'auditing' and mark as a risk
            const table = isProjectTask ? 'project_tasks' : 'tasks';
            await run(`UPDATE ${table} SET status = 'pending', priority = 'urgent' WHERE id = $1`, [taskId]);

            // Optionally emit an event to trigger a real 'tpl_resource_allocation' workflow
            // eventBus.publish('RESOURCE_AUDIT_REQUIRED', payload);

        } catch (error) {
            console.error('🤖 [CollaborationAgent] Resource gating failed:', error);
        }
    }

    /**
     * Handle Task Submission: Trigger automated archiving for final results
     */
    async handleTaskSubmitted(payload) {
        const { taskId, userId, title: taskTitle } = payload;

        try {
            console.log(`🤖 [CollaborationAgent] Archiving final results for task: ${taskId}`);

            // 1. Fetch all 'final' attachments for this task
            const attachments = await query(
                'SELECT * FROM task_attachments WHERE task_id = $1 AND stage_type = $2',
                [taskId, 'final']
            );

            if (!attachments || attachments.length === 0) {
                console.log(`🤖 [CollaborationAgent] No final attachments found for task ${taskId}. Skipping archiving.`);
                return;
            }

            // 2. Determine Mirror Hierarchy Path
            const task = await queryOne('SELECT project_id, tags FROM tasks WHERE id = $1', [taskId]);
            let primaryLabel = '任务协作';
            let secondaryLabel = task.project_id ? '项目管理' : '任务管理';

            // Tag-based routing for Business Special modules
            const tags = task.tags || '';
            if (tags.includes('设备管理')) {
                primaryLabel = '业务专项';
                secondaryLabel = '设备管理';
            } else if (tags.includes('OBD') || tags.includes('OBD数据') || tags.includes('智能体开发')) {
                console.log('🤖 [CollaborationAgent] Agent Development/OBD data excluded from general archiving.');
                return;
            } else if (tags.includes('TCO')) {
                primaryLabel = '业务专项';
                secondaryLabel = 'TCO模型';
            }

            const modulePath = `${primaryLabel} / ${secondaryLabel}`;

            // 3. Perform Archiving for each attachment
            for (const attach of attachments) {
                const archiveResult = await archiveService.archiveFile({
                    filePath: attach.file_path,
                    fileName: attach.file_name,
                    title: `${taskTitle} - ${attach.file_name}`,
                    userId: attach.uploaded_by || userId,
                    modulePath,
                    sourceModule: 'tasks',
                    sourceId: taskId,
                    isPrivate: true // Default to private as per user request
                });

                if (archiveResult.success) {
                    console.log(`🤖 [CollaborationAgent] Successfully archived: ${attach.file_name} -> doc:${archiveResult.docId}`);
                }
            }

        } catch (error) {
            console.error('🤖 [CollaborationAgent] Task archiving failed:', error);
        }
    }

    /**
     * Archive Workflow attachments upon approval
     */
    async handleWorkflowArchiving(payload) {
        const { id: requestId, applicantId, title: workflowTitle } = payload;

        try {
            // Fetch attachments for this workflow
            const attachments = await query(
                'SELECT * FROM workflow_attachments WHERE request_id = $1',
                [requestId]
            );

            if (!attachments || attachments.length === 0) return;

            console.log(`🤖 [CollaborationAgent] Archiving ${attachments.length} attachments for workflow: ${workflowTitle}`);

            // Path mapping for Workflows
            const primaryLabel = '任务协作';
            const secondaryLabel = '工作流审批';
            const modulePath = `${primaryLabel} / ${secondaryLabel}`;

            for (const attach of attachments) {
                await archiveService.archiveFile({
                    filePath: attach.file_path,
                    fileName: attach.file_name,
                    title: `[审批归档] ${workflowTitle} - ${attach.file_name}`,
                    userId: attach.uploaded_by || applicantId,
                    modulePath,
                    sourceModule: 'workflows',
                    sourceId: requestId,
                    isPrivate: true
                });
            }
        } catch (error) {
            console.error('🤖 [CollaborationAgent] Workflow archiving failed:', error);
        }
    }

    /**
     * Archive Project deliverables upon Milestone completion
     */
    async handleMilestoneCompleted(payload) {
        const { projectId, milestoneId, userId, milestone } = payload;

        try {
            console.log(`🤖 [CollaborationAgent] Archiving deliverables for milestone: ${milestone?.name || milestoneId}`);

            // 1. Fetch Project info for path
            const project = await queryOne('SELECT name, tags FROM projects WHERE id = $1', [projectId]);
            if (!project) return;

            // Exclusion check for Agent Development category
            const tags = project.tags || '';
            if (tags.includes('智能体开发') || tags.includes('OBD') || tags.includes('OBD数据')) {
                console.log(`🤖 [CollaborationAgent] Project ${project.name} belongs to Agent Development, skipping archiving.`);
                return;
            }

            // 2. Fetch all project documents
            const documents = await query(
                'SELECT * FROM project_documents WHERE project_id = $1',
                [projectId]
            );

            if (!documents || documents.length === 0) {
                console.log(`🤖 [CollaborationAgent] No project documents found for project ${projectId}.`);
                return;
            }

            // Path mapping
            const modulePath = `任务协作 / 项目管理 / ${project.name} / ${milestone?.name || '里程碑归档'}`;

            for (const doc of documents) {
                // Deduplication check: Has this project document been archived?
                const existing = await queryOne(
                    'SELECT id FROM documents WHERE source_module = $1 AND source_id = $2 AND file_name = $3',
                    ['projects', projectId, doc.name]
                );

                if (existing) {
                    console.log(`🤖 [CollaborationAgent] Skipping already archived project document: ${doc.name}`);
                    continue;
                }

                await archiveService.archiveFile({
                    filePath: doc.file_url, // Path to the uploaded file
                    fileName: doc.name,
                    title: `[项目归档] ${project.name} - ${doc.name}`,
                    userId: doc.uploaded_by || userId,
                    modulePath,
                    sourceModule: 'projects',
                    sourceId: projectId,
                    isPrivate: true
                });
            }
        } catch (error) {
            console.error('🤖 [CollaborationAgent] Project archiving failed:', error);
        }
    }
}

module.exports = new CollaborationAgent();
