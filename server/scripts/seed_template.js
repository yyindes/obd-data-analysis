const { run } = require('../db');
const { v4: uuidv4 } = require('uuid');

async function seed() {
    const tplId = 'tpl_task_acceptance';
    try {
        await run(`INSERT INTO workflow_templates (id, name, description, steps, form_fields, is_active, created_at) 
    VALUES ($1, $2, $3, $4, $5, 1, CURRENT_TIMESTAMP) 
    ON CONFLICT (id) DO UPDATE SET 
      name = EXCLUDED.name,
      steps = EXCLUDED.steps,
      form_fields = EXCLUDED.form_fields`, [
            tplId,
            '任务成果验收流程',
            '当任务执行者提交成果后，自动发起的审批流程',
            JSON.stringify([
                { id: 'step_1', title: '任务发起人验收', role: 'creator', type: 'approval' }
            ]),
            JSON.stringify([
                { id: 'task_summary', label: '任务摘要', type: 'text', required: true, readonly: true },
                { id: 'task_result', label: '交付成果', type: 'textarea', required: true, readonly: true },
                { id: 'task_id', label: '任务ID', type: 'hidden', required: true }
            ])
        ]);
        console.log('✅ Workflow Template Seeded Successfully');
    } catch (err) {
        console.error('❌ Seeding failed:', err);
    }
}

seed();
