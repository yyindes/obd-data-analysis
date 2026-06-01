/**
 * 审批工作流工具
 * 包含工作流审批、跟踪等功能
 */

const { query, queryOne, run } = require('../../../db');
const { v4: uuidv4 } = require('uuid');

const workflowTools = {
    // 获取待审批列表
    get_pending_approvals: {
        description: '获取待我审批的工作流申请',
        parameters: [],
        execute: async (params, userId) => {
            try {
                const approvals = await query(`
          SELECT wr.id, wr.title, wr.status, wr.current_step, wr.created_at,
                 wt.name as template_name, wt.type as workflow_type,
                 u.username as applicant, u.real_name as applicant_name
          FROM workflow_requests wr
          JOIN workflow_templates wt ON wr.template_id = wt.id
          JOIN users u ON wr.applicant_id = u.id
          WHERE wr.status = 'pending'
          ORDER BY wr.created_at DESC
          LIMIT 20
        `, []);

                return {
                    success: true,
                    data: approvals,
                    message: approvals.length > 0 ? `有 ${approvals.length} 个待审批申请` : '暂无待审批申请'
                };
            } catch (error) {
                console.error('get_pending_approvals error:', error);
                return { success: false, message: '获取待审批列表时出错: ' + error.message };
            }
        }
    },

    // 审批工作流
    approve_workflow: {
        description: '审批工作流申请（通过或拒绝）',
        parameters: ['request_id', 'action', 'comment'],
        execute: async (params, userId) => {
            try {
                const { request_id, action, comment } = params;

                if (!request_id || !action) {
                    return { success: false, message: '请提供申请ID和审批操作' };
                }
                if (!['approve', 'reject'].includes(action)) {
                    return { success: false, message: '审批操作必须是 approve 或 reject' };
                }

                // 获取申请信息
                const request = await queryOne(`
          SELECT wr.*, wt.steps
          FROM workflow_requests wr
          JOIN workflow_templates wt ON wr.template_id = wt.id
          WHERE wr.id = $1
        `, [request_id]);

                if (!request) {
                    return { success: false, message: '申请不存在' };
                }
                if (request.status !== 'pending') {
                    return { success: false, message: '该申请已经处理过' };
                }

                const approvalId = uuidv4();
                const steps = JSON.parse(request.steps || '[]');
                const currentStep = request.current_step || 0;

                // 记录审批
                await run(`
          INSERT INTO workflow_approvals (id, request_id, approver_id, step, action, comment, created_at)
          VALUES ($1, $2, $3, $4, $5, $6, NOW())
        `, [approvalId, request_id, userId, currentStep, action, comment || '']);

                // 更新申请状态
                let newStatus = 'pending';
                let newStep = currentStep;

                if (action === 'reject') {
                    newStatus = 'rejected';
                } else if (currentStep >= steps.length - 1) {
                    newStatus = 'approved';
                } else {
                    newStep = currentStep + 1;
                }

                await run(`
          UPDATE workflow_requests
          SET status = $1, current_step = $2, updated_at = NOW()
          WHERE id = $3
        `, [newStatus, newStep, request_id]);

                return {
                    success: true,
                    data: { request_id, action, newStatus, newStep },
                    message: action === 'approve' ? '已通过审批' : '已拒绝申请'
                };
            } catch (error) {
                console.error('approve_workflow error:', error);
                return { success: false, message: '审批处理时出错: ' + error.message };
            }
        }
    },

    // 跟踪工作流
    track_workflow: {
        description: '跟踪工作流申请的审批进度',
        parameters: ['request_id'],
        execute: async (params, userId) => {
            try {
                const { request_id } = params;

                if (!request_id) {
                    // 获取用户自己的申请列表
                    const myRequests = await query(`
            SELECT wr.id, wr.title, wr.status, wr.current_step, wr.created_at,
                   wt.name as template_name, wt.type as workflow_type
            FROM workflow_requests wr
            JOIN workflow_templates wt ON wr.template_id = wt.id
            WHERE wr.applicant_id = $1
            ORDER BY wr.created_at DESC
            LIMIT 10
          `, [userId]);

                    return {
                        success: true,
                        data: myRequests,
                        message: `您有 ${myRequests.length} 个工作流申请`
                    };
                }

                // 获取单个申请详情
                const request = await queryOne(`
          SELECT wr.*, wt.name as template_name, wt.steps,
                 u.username as applicant, u.real_name as applicant_name
          FROM workflow_requests wr
          JOIN workflow_templates wt ON wr.template_id = wt.id
          JOIN users u ON wr.applicant_id = u.id
          WHERE wr.id = $1
        `, [request_id]);

                if (!request) {
                    return { success: false, message: '申请不存在' };
                }

                // 获取审批记录
                const approvals = await query(`
          SELECT wa.*, u.username as approver, u.real_name as approver_name
          FROM workflow_approvals wa
          JOIN users u ON wa.approver_id = u.id
          WHERE wa.request_id = $1
          ORDER BY wa.created_at ASC
        `, [request_id]);

                const steps = JSON.parse(request.steps || '[]');
                const statusLabels = {
                    pending: '待审批',
                    approved: '已通过',
                    rejected: '已拒绝'
                };

                return {
                    success: true,
                    data: {
                        id: request.id,
                        title: request.title,
                        template_name: request.template_name,
                        applicant: request.applicant_name || request.applicant,
                        status: request.status,
                        status_label: statusLabels[request.status] || request.status,
                        current_step: request.current_step,
                        total_steps: steps.length,
                        steps: steps.map((s, i) => ({
                            ...s,
                            index: i,
                            completed: i < request.current_step,
                            current: i === request.current_step
                        })),
                        approvals,
                        created_at: request.created_at
                    },
                    message: `申请状态: ${statusLabels[request.status]}`
                };
            } catch (error) {
                console.error('track_workflow error:', error);
                return { success: false, message: '跟踪工作流时出错: ' + error.message };
            }
        }
    }
};

module.exports = workflowTools;
