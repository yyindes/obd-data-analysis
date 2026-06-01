const { run } = require('../db');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');

async function seed() {
    console.log('🌱 Seeding additional workflow templates...');
    await db.initDatabase();

    const templates = [
        {
            id: 'tpl_general',
            name: '通用审批流程',
            type: 'general',
            description: '适用于未归类的通用事项审批',
            steps: [
                { id: 'approve_manager', title: '部门主管审批', role: 'dept_manager', type: 'approval' },
                { id: 'approve_admin', title: '行政审批', role: 'admin', type: 'approval' }
            ],
            form_fields: [
                { id: 'title', label: '申请事项', type: 'text', required: true },
                { id: 'details', label: '详细说明', type: 'textarea', required: true },
                { id: 'attachments', label: '附件', type: 'file', required: false }
            ]
        },
        {
            id: 'tpl_contract_review',
            name: '合同审批流程',
            type: 'contract',
            description: '适用于各类业务合同的审核与签订流程',
            steps: [
                { id: 'review_legal', title: '法务审核', role: 'legal', type: 'approval' },
                { id: 'review_finance', title: '财务审核', role: 'finance', type: 'approval' },
                { id: 'review_manager', title: '总经理审批', role: 'manager', type: 'approval' }
            ],
            form_fields: [
                { id: 'contract_name', label: '合同名称', type: 'text', required: true },
                { id: 'partner_name', label: '合作方', type: 'text', required: true },
                { id: 'amount', label: '合同金额', type: 'number', required: true },
                { id: 'contract_file', label: '合同附件', type: 'file', required: true }
            ]
        },
        {
            id: 'tpl_payment_request',
            name: '付款申请流程',
            type: 'payment',
            description: '对外付款、报销等资金支出的审批',
            steps: [
                { id: 'verify_manager', title: '部门主管审核', role: 'dept_manager', type: 'approval' },
                { id: 'verify_finance', title: '财务复核', role: 'finance', type: 'approval' },
                { id: 'approve_cfo', title: '财务总监审批', role: 'cfo', type: 'approval' }
            ],
            form_fields: [
                { id: 'payee', label: '收款方', type: 'text', required: true },
                { id: 'amount', label: '付款金额', type: 'number', required: true },
                { id: 'bank_account', label: '银行账号', type: 'text', required: true },
                { id: 'reason', label: '付款事由', type: 'textarea', required: true }
            ]
        },
        {
            id: 'tpl_seal_usage',
            name: '用印申请流程',
            type: 'administrative',
            description: '公章、合同章等印章使用申请',
            steps: [
                { id: 'approve_manager', title: '主管审批', role: 'dept_manager', type: 'approval' },
                { id: 'approve_admin', title: '行政审批', role: 'admin', type: 'approval' },
                { id: 'seal_keeper', title: '印章管理员盖章', role: 'admin_staff', type: 'approval' }
            ],
            form_fields: [
                { id: 'seal_type', label: '印章类型', type: 'select', options: ['公章', '合同章', '财务章', '法人章'], required: true },
                { id: 'file_name', label: '用印文件名称', type: 'text', required: true },
                { id: 'count', label: '用印份数', type: 'number', required: true },
                { id: 'is_out', label: '是否外带', type: 'select', options: ['否', '是'], required: true }
            ]
        },
        {
            id: 'tpl_recruitment',
            name: '招聘需求申请',
            type: 'hr',
            description: '各部门新增人员招聘需求申请',
            steps: [
                { id: 'dept_head', title: '部门负责人审批', role: 'dept_head', type: 'approval' },
                { id: 'hr_review', title: '人力资源审核', role: 'hr', type: 'approval' },
                { id: 'ceo_approve', title: '总经理审批', role: 'ceo', type: 'approval' }
            ],
            form_fields: [
                { id: 'position', label: '招聘岗位', type: 'text', required: true },
                { id: 'headcount', label: '招聘人数', type: 'number', required: true },
                { id: 'salary_range', label: '薪资范围', type: 'text', required: true },
                { id: 'job_desc', label: '岗位职责', type: 'textarea', required: true }
            ]
        },
        {
            id: 'tpl_office_supplies',
            name: '办公用品申领',
            type: 'administrative',
            description: '日常办公文具、设备耗材申领',
            steps: [
                { id: 'admin_check', title: '行政核对', role: 'admin', type: 'approval' }
            ],
            form_fields: [
                { id: 'items', label: '申领物品清单', type: 'textarea', required: true },
                { id: 'usage_date', label: '预计使用时间', type: 'date', required: true }
            ]
        },
        {
            id: 'tpl_visitor',
            name: '访客预约',
            type: 'administrative',
            description: '外部人员来访预约登记',
            steps: [
                { id: 'reception', title: '前台确认', role: 'reception', type: 'approval' }
            ],
            form_fields: [
                { id: 'visitor_name', label: '访客姓名', type: 'text', required: true },
                { id: 'visitor_company', label: '访客单位', type: 'text', required: true },
                { id: 'visit_time', label: '来访时间', type: 'datetime-local', required: true },
                { id: 'visit_reason', label: '来访事由', type: 'text', required: true }
            ]
        }
    ];

    try {
        for (const tpl of templates) {
            await run(`INSERT INTO workflow_templates (id, name, type, description, steps, form_fields, is_active, created_at) 
                VALUES ($1, $2, $3, $4, $5, $6, 1, CURRENT_TIMESTAMP) 
                ON CONFLICT (id) DO UPDATE SET 
                  name = EXCLUDED.name,
                  type = EXCLUDED.type,
                  description = EXCLUDED.description,
                  steps = EXCLUDED.steps,
                  form_fields = EXCLUDED.form_fields`, [
                tpl.id,
                tpl.name,
                tpl.type,
                tpl.description,
                JSON.stringify(tpl.steps),
                JSON.stringify(tpl.form_fields)
            ]);
            console.log(`✅ Seeded: ${tpl.name}`);
        }
        console.log('🎉 All templates seeded successfully!');
    } catch (err) {
        console.error('❌ Seeding failed:', err);
    } finally {
        // 关键修复：确保脚本结束时关闭连接，否则容器内的node进程可能挂起
        await db.closeDatabase();
    }
}

seed();
