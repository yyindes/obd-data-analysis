/**
 * Task-Workflow Integration Templates Initializer
 * Ensures required workflow templates exist for task management integration
 * 
 * Templates:
 * - tpl_task_acceptance: Standard task acceptance workflow
 * - tpl_urgent_task: Urgent task creation approval
 * - tpl_major_task: Major task (>40 hours) approval
 */

const { queryOne, run } = require('../db');
const { v4: uuidv4 } = require('uuid');

const TASK_WORKFLOW_TEMPLATES = [
    {
        id: 'tpl_task_acceptance',
        name: '任务验收审批',
        type: 'task_acceptance',
        description: '任务完成后提交验收，由任务创建者审核',
        is_active: 1,
        steps: JSON.stringify([
            {
                id: 'step_1',
                name: '创建者验收',
                approver_type: 'task_creator',
                description: '任务创建者审核成果'
            }
        ]),
        form_fields: JSON.stringify([
            { name: 'task_summary', label: '任务摘要', type: 'text', required: true },
            { name: 'task_result', label: '成果描述', type: 'textarea' },
            { name: 'task_id', label: '关联任务', type: 'hidden' },
            { name: 'review_score', label: '评分', type: 'rating', min: 1, max: 5 },
            { name: 'review_comment', label: '审核意见', type: 'textarea' }
        ]),
        logic_rules: JSON.stringify([])
    },
    {
        id: 'tpl_urgent_task',
        name: '紧急任务审批',
        type: 'task_creation',
        description: '创建紧急任务时自动触发，需上级审批',
        is_active: 1,
        steps: JSON.stringify([
            {
                id: 'step_1',
                name: '直属领导审批',
                approver_type: 'department_manager',
                description: '部门经理确认紧急任务必要性'
            },
            {
                id: 'step_2',
                name: '分管副总确认',
                approver_type: 'executive',
                skip_condition: 'estimated_hours < 24',
                description: '大型紧急任务需分管领导批准'
            }
        ]),
        form_fields: JSON.stringify([
            { name: 'task_title', label: '任务标题', type: 'text', required: true },
            { name: 'task_description', label: '任务描述', type: 'textarea' },
            { name: 'urgency_reason', label: '紧急原因', type: 'textarea', required: true },
            { name: 'estimated_hours', label: '预估工时', type: 'number' },
            { name: 'task_id', label: '关联任务', type: 'hidden' }
        ]),
        logic_rules: JSON.stringify([
            { condition: 'estimated_hours < 24', action: 'skip_step', target_step: 1 }
        ])
    },
    {
        id: 'tpl_major_task',
        name: '重大任务审批',
        type: 'task_creation',
        description: '预估工时超过40小时的任务需审批',
        is_active: 1,
        steps: JSON.stringify([
            {
                id: 'step_1',
                name: '部门经理审批',
                approver_type: 'department_manager',
                description: '确认任务必要性和资源分配'
            },
            {
                id: 'step_2',
                name: '项目总监确认',
                approver_type: 'role:project_director',
                skip_condition: 'estimated_hours < 80',
                description: '超大型任务需项目总监确认'
            }
        ]),
        form_fields: JSON.stringify([
            { name: 'task_title', label: '任务标题', type: 'text', required: true },
            { name: 'task_description', label: '任务描述', type: 'textarea' },
            { name: 'estimated_hours', label: '预估工时', type: 'number', required: true },
            { name: 'resource_requirements', label: '资源需求', type: 'textarea' },
            { name: 'task_id', label: '关联任务', type: 'hidden' }
        ]),
        logic_rules: JSON.stringify([
            { condition: 'estimated_hours < 80', action: 'skip_step', target_step: 1 }
        ])
    }
];

async function initTaskWorkflowTemplates() {
    console.log('[TaskWorkflowInit] Checking workflow templates...');

    for (const template of TASK_WORKFLOW_TEMPLATES) {
        try {
            const existing = await queryOne('SELECT id FROM workflow_templates WHERE id = $1', [template.id]);

            if (!existing) {
                console.log(`[TaskWorkflowInit] Creating template: ${template.id}`);
                await run(`
          INSERT INTO workflow_templates (id, name, type, description, is_active, steps, form_fields, logic_rules, created_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)
        `, [
                    template.id,
                    template.name,
                    template.type,
                    template.description,
                    template.is_active,
                    template.steps,
                    template.form_fields,
                    template.logic_rules
                ]);
                console.log(`[TaskWorkflowInit] ✅ Created: ${template.name}`);
            } else {
                console.log(`[TaskWorkflowInit] ⏭️ Template exists: ${template.id}`);
            }
        } catch (error) {
            console.error(`[TaskWorkflowInit] ❌ Error creating ${template.id}:`, error.message);
        }
    }

    console.log('[TaskWorkflowInit] Template initialization complete.');
}

module.exports = { initTaskWorkflowTemplates };
