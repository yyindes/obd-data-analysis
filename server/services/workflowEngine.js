/**
 * Workflow Engine Service
 * Handles graph-based workflow execution, parallel approvals, and dynamic routing
 */
const { v4: uuidv4 } = require('uuid');
const { run, query, queryOne } = require('../db');
const eventBus = require('./eventBus');

class WorkflowEngine {

    /**
     * Parse flow chart data to finding specific node
     */
    findNode(flowChart, nodeId) {
        if (!flowChart || !flowChart.nodes) return null;
        return flowChart.nodes.find(n => n.id === nodeId);
    }

    getStartNode(flowChart) {
        if (!flowChart || !flowChart.nodes) return null;
        return flowChart.nodes.find(n => n.type === 'input' || n.type === 'start');
    }

    /**
     * Start a flow, find first actionable step
     */
    async startFlow(flowChart, formData) {
        const startNode = this.getStartNode(flowChart);
        if (!startNode) return { nextNodeId: 0, status: 'pending' }; // Fallback to index 0

        // Find edge from start
        const edges = this.getOutgoingEdges(flowChart, startNode.id);

        for (const edge of edges) {
            if (this.evaluateCondition(edge.data, formData)) {
                return { nextNodeId: edge.target, status: 'pending' };
            }
        }

        return { nextNodeId: null, status: 'error' };
    }

    /**
     * Get outgoing edges from a node
     */
    getOutgoingEdges(flowChart, nodeId) {
        if (!flowChart || !flowChart.edges) return [];
        return flowChart.edges.filter(e => e.source === nodeId);
    }

    /**
     * Evaluate condition logic (Enhanced with AND/OR support)
     */
    evaluateCondition(edgeData, formData) {
        if (!edgeData || !edgeData.condition) return true;

        const evaluate = (condition) => {
            if (condition.logic === 'AND') {
                return (condition.rules || []).every(rule => evaluate(rule));
            }
            if (condition.logic === 'OR') {
                return (condition.rules || []).some(rule => evaluate(rule));
            }

            // Leaf node: field operator value
            const { field, operator, value } = condition;
            const formValue = formData[field];

            if (operator === '==') return formValue == value;
            if (operator === '!=') return formValue != value;
            if (operator === '>') return Number(formValue) > Number(value);
            if (operator === '<') return Number(formValue) < Number(value);
            if (operator === 'contains') return String(formValue).includes(String(value));

            return true;
        };

        return evaluate(edgeData.condition);
    }

    /**
     * Approval Sentinel: Budget Auto-interception Logic
     */
    async validateBudget(requestId, formData, templateType) {
        if (templateType !== 'finance' && templateType !== 'payment') return null;

        const amount = parseFloat(formData.amount || formData.budget || 0);
        if (amount <= 0) return null;

        // Extract department_id from user (applicant)
        // Ideally we pass applicantId or fetch it, but here we can try to fetch request details if not passed
        const request = await queryOne('SELECT applicant_id, logic_trace FROM workflow_requests WHERE id = $1', [requestId]);
        if (!request) return null; // Should not happen

        const applicant = await queryOne('SELECT department_id FROM users WHERE id = $1', [request.applicant_id]);
        if (!applicant || !applicant.department_id) return null;

        const year = new Date().getFullYear();
        // Assuming category matches or we use a general budget for now. 
        // In a real app we'd map formData.category to budget category. 
        // For this demo, we check a general 'Departmental' budget or specific if available.
        const budget = await queryOne(`
            SELECT * FROM budgets 
            WHERE department_id = $1 AND year = $2 
            ORDER BY created_at DESC LIMIT 1
        `, [applicant.department_id, year]);

        if (!budget) {
            // No budget set, maybe warn?
            return null;
        }

        const remaining = parseFloat(budget.total_amount) - parseFloat(budget.used_amount);

        let alert = null;
        let interception = null;

        if (amount > remaining) {
            // CRITICAL: Over Budget
            alert = {
                type: 'sentinel_interception',
                level: 'critical',
                message: `[审批哨兵] 预算拦截：申请金额 ${amount} 超过部门剩余预算 ${remaining}。系统已自动升级审批流程。`,
                timestamp: new Date().toISOString(),
                action: 'upgrade_approval'
            };
            interception = 'SENTINEL_OVER_BUDGET';
        } else if (amount > 50000) {
            alert = {
                type: 'sentinel_alert',
                level: 'high',
                message: `[审批哨兵] 大额支出预警：金额 ${amount} 已超过 50,000 元阈值，建议核对预算指标。`,
                timestamp: new Date().toISOString()
            };
        } else if (amount > 10000) {
            alert = {
                type: 'sentinel_alert',
                level: 'medium',
                message: `[审批哨兵] 预算提醒：金额 ${amount} 属于中等支出，请注意费用合规性。`,
                timestamp: new Date().toISOString()
            };
        }

        if (alert) {
            // Append to logic_trace of the request
            const trace = JSON.parse(request.logic_trace || '[]');
            trace.push(alert);
            await run('UPDATE workflow_requests SET logic_trace = $1 WHERE id = $2', [JSON.stringify(trace), requestId]);
            return interception ? { status: interception, alert } : null; // Return interception status if critical
        }

        return null;
    }

    /**
     * Determine next step(s) based on current state and graph
     * Returns: { nextNodeId: string|null, status: 'pending'|'approved'|'rejected' }
     */
    async determineNextStep(requestId, currentStepId, action, flowChart, formData, options = {}) {
        console.log(`[WorkflowEngine] Determining next step for ${requestId} from ${currentStepId} (${action})`);

        // Phase 7: Approval Sentinel Check
        const sentinelResult = await this.validateBudget(requestId, formData, options.templateType);

        if (sentinelResult && sentinelResult.status === 'SENTINEL_OVER_BUDGET') {
            // DYNAMIC ROUTING: Inject a special "Manager Approval" or "CFO" step
            // For simplicity, we redirect to a specific role or admin
            // We need to return a "pending" status but with a specific Next Step target that might not exist in the chart.
            // Or we force a lookup for a node with specific role.

            // Strategy: Force next step to be a dynamically resolved "OverBudgetApprover"
            // Since we can't easily modify the chart structure on the fly without complex UI sync,
            // we will simulate it by returning a Virtual Step ID or mapping to an existing Admin node if possible.
            // BETTER: Return a specific status that processApproval handles by assigning to Admin/CFO directly.
            return { nextNodeId: 'SENTINEL_OVERRIDE_STEP', status: 'pending', overrideApprovers: ['role:admin'] };
        }

        // If rejected, usually goes to End or specific Reject Path
        if (action === 'reject') {
            return { nextNodeId: null, status: 'rejected' };
        }

        // Find current node
        const currentNode = this.findNode(flowChart, currentStepId);
        if (!currentNode) {
            // Implicit start? or error
            console.error('Current node not found in chart');
            return { nextNodeId: null, status: 'error' };
        }

        // Logic for "Approval Node" - Check if *fully* approved
        // This supports countersign (AND/OR)
        if (currentNode.type === 'approvalNode') {
            const isCountersign = currentNode.data?.approvalMode === 'AND'; // OR default

            if (isCountersign) {
                // Check if ALL approvers have approved
                const allApproved = await this.checkAllApproversApproved(requestId, currentStepId, currentNode.data?.approvers);
                if (!allApproved) {
                    console.log('Countersign: Not all approvers have approved yet.');
                    return { nextNodeId: currentStepId, status: 'pending' }; // Stay on current step
                }
            }
        }

        // Move forward
        const edges = this.getOutgoingEdges(flowChart, currentStepId);

        // Find valid edge
        for (const edge of edges) {
            if (this.evaluateCondition(edge.data, formData)) {
                return { nextNodeId: edge.target, status: 'pending' };
            }
        }

        // No valid outgoing edge -> End of flow?
        return { nextNodeId: null, status: 'approved' };
    }

    async checkAllApproversApproved(requestId, stepId, requiredApprovers) {
        // Fetch all approvals for this request and step
        const approvals = await query(`
            SELECT approver_id FROM workflow_approvals 
            WHERE request_id = $1 AND step = $2 AND action = 'approve'
        `, [requestId, stepId]);

        const approvedUserIds = new Set(approvals.map(a => a.approver_id));

        if (!requiredApprovers || !Array.isArray(requiredApprovers) || requiredApprovers.length === 0) {
            return true;
        }

        for (const approver of requiredApprovers) {
            // approver might be string (ID) or object
            const userId = typeof approver === 'string' ? approver : approver.id;
            if (!approvedUserIds.has(userId)) {
                return false;
            }
        }

        return true;
    }

    async resolveApprovers(nodeData, applicantId, options = {}) {
        if (!nodeData) return [];
        const { approverType, approvers } = nodeData;

        try {
            let resolvedIds = [];
            if (approverType === 'user' || !approverType) {
                if (Array.isArray(approvers)) {
                    resolvedIds = approvers.map(a => (typeof a === 'object' ? a.id : a));
                }
            } else if (approverType === 'manager') {
                const applicant = await queryOne('SELECT department_id FROM users WHERE id = $1', [applicantId]);
                if (applicant && applicant.department_id) {
                    const level = nodeData.managerLevel || 1;
                    let currentDeptId = applicant.department_id;
                    let resolvedManagerId = null;

                    for (let i = 0; i < level; i++) {
                        const dept = await queryOne('SELECT manager_id, parent_id FROM departments WHERE id = $1', [currentDeptId]);
                        if (!dept) break;

                        // [Smart Fix] If found manager is the applicant, force move to parent
                        if (dept.manager_id && dept.manager_id !== applicantId) {
                            resolvedManagerId = dept.manager_id;
                        } else {
                            // If manager is self, or no manager, continue up
                            if (dept.manager_id === applicantId) {
                                console.log(`[WorkflowEngine] Applicant ${applicantId} is manager of dept ${currentDeptId}, looking up...`);
                            }
                        }

                        // Stop if we found a valid manager AND we satisfied the level requirement?
                        // Actually, 'level' usually means "Direct Manager" (1), "Director" (2).
                        // If Level 1 is self, Level 1 becomes the Parent Manager.

                        if (resolvedManagerId && dept.manager_id !== applicantId && i >= level - 1) {
                            break;
                        }

                        if (!dept.parent_id) break;
                        currentDeptId = dept.parent_id;
                    }
                    if (resolvedManagerId) resolvedIds = [resolvedManagerId];
                }
            } else if (approverType === 'role') {
                const roleCode = Array.isArray(approvers) ? approvers[0] : approvers;
                if (roleCode) {
                    const users = await query('SELECT id FROM users WHERE role = $1', [roleCode]);
                    resolvedIds = users.map(u => u.id);
                }
            } else if (approverType === 'self_select') {
                resolvedIds = options.selectedApprovers || [];
            }

            // Phase 7: Resolve Proxies (Delegation)
            if (resolvedIds.length > 0) {
                const now = new Date().toISOString();
                const proxies = await query(`
                    SELECT owner_id, proxy_id FROM workflow_proxies 
                    WHERE owner_id = ANY($1) AND is_active = 1 
                    AND start_date <= $2 AND end_date >= $2
                `, [resolvedIds, now]);

                // Return unique list of original IDs + their proxies
                const finalIds = new Set(resolvedIds);
                proxies.forEach(p => finalIds.add(p.proxy_id));
                return Array.from(finalIds);
            }

            return resolvedIds;
        } catch (error) {
            console.error('[WorkflowEngine] Resolve error:', error);
            return [];
        }
    }

    /**
     * Unified Approval Processor
     */
    async processApproval(requestId, approverId, action, comment, options = {}) {
        const request = await queryOne('SELECT * FROM workflow_requests WHERE id = $1', [requestId]);
        if (!request) throw new Error('Request not found');

        const template = await queryOne('SELECT type, steps, flow_chart FROM workflow_templates WHERE id = $1', [request.template_id]);
        const flowChart = template.flow_chart ? JSON.parse(template.flow_chart) : null;
        const formData = JSON.parse(request.form_data || '{}');

        // Verify Proxy Permission
        const currentApprovers = await query('SELECT user_id FROM workflow_current_approvers WHERE request_id = $1', [requestId]);
        const allowedUserIds = currentApprovers.map(a => a.user_id);

        if (!allowedUserIds.includes(approverId)) {
            // Check if this user is a proxy for any of the allowed users
            const now = new Date().toISOString();
            const proxyCheck = await queryOne(`
                SELECT id FROM workflow_proxies 
                WHERE proxy_id = $1 AND owner_id = ANY($2) 
                AND is_active = 1 AND start_date <= $3 AND end_date >= $3
            `, [approverId, allowedUserIds, now]);

            if (!proxyCheck) {
                // Auto-pass if Admin? No, strict by default.
                // Allow Admin force approval?
                const approverUser = await queryOne('SELECT role FROM users WHERE id = $1', [approverId]);
                if (approverUser?.role !== 'admin') {
                    throw new Error('You are not authorized to approve this request');
                }
            }
            console.log(`[WorkflowEngine] Proxy/Admin approval detected: ${approverId}`);
        }

        // Record approval
        const approvalId = uuidv4();
        await run(
            'INSERT INTO workflow_approvals (id, request_id, approver_id, step, action, comment) VALUES ($1, $2, $3, $4, $5, $6)',
            [approvalId, requestId, approverId, request.current_step, action, comment || '']
        );

        if (action === 'reject') {
            await run('UPDATE workflow_requests SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', ['rejected', requestId]);
            await run('DELETE FROM workflow_current_approvers WHERE request_id = $1', [requestId]);

            eventBus.publish('WORKFLOW_UPDATED', {
                id: requestId,
                templateId: template.id,
                status: 'rejected',
                formData: formData,
                applicantId: request.applicant_id,
                title: request.title,
                reviewerId: approverId,
                reviewComment: comment
            });

            return { status: 'rejected' };
        }

        let nextStatus = 'pending';
        let nextStep = null;

        if (flowChart) {
            const result = await this.determineNextStep(requestId, request.current_step, action, flowChart, formData, { templateType: template.type });
            if (result.status === 'approved') nextStatus = 'approved';
            else if (result.status === 'rejected') nextStatus = 'rejected';
            else nextStep = result.nextNodeId;
        } else {
            // [Fix] Handle linear Steps correctly
            const steps = JSON.parse(template.steps || '[]');
            const currentStepIdx = parseInt(request.current_step);

            if (currentStepIdx >= steps.length - 1) {
                nextStatus = 'approved';
            } else {
                nextStep = (currentStepIdx + 1).toString();
            }
        }

        if (nextStatus === 'approved') {
            await run('UPDATE workflow_requests SET status = $1, updated_at = CURRENT_TIMESTAMP, completed_at = CURRENT_TIMESTAMP WHERE id = $2', ['approved', requestId]);
            await run('DELETE FROM workflow_current_approvers WHERE request_id = $1', [requestId]);

            // Phase 7: Update efficiency stats
            await this.updateAverageDuration(request.template_id);

            eventBus.publish('WORKFLOW_UPDATED', {
                id: requestId,
                templateId: template.id,
                status: 'approved',
                formData: formData,
                applicantId: request.applicant_id,
                title: request.title,
                reviewerId: approverId,
                reviewComment: comment
            });

            return { status: 'approved' };
        } else {
            await run('UPDATE workflow_requests SET current_step = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [nextStep, requestId]);

            let nextApprovers = [];
            if (flowChart) {
                const nextNode = this.findNode(flowChart, nextStep);
                if (nextNode) {
                    nextApprovers = await this.resolveApprovers(nextNode.data, request.applicant_id, options);
                }
            } else {
                // [Fix] Resolve approvers for linear steps 
                const steps = JSON.parse(template.steps || '[]');
                const nextStepIdx = parseInt(nextStep);
                if (steps[nextStepIdx]) {
                    nextApprovers = await this.resolveApprovers(steps[nextStepIdx], request.applicant_id, {
                        ...options,
                        // Try to extract applicant level from formData if not in options
                        applicant_level: options.applicant_level || formData.applicant_level
                    });
                } else {
                    // Fallback to admin if step definition missing
                    console.log('Step definition missing, falling back to admin');
                    const admins = await query("SELECT id FROM users WHERE role = 'admin'");
                    nextApprovers = admins.map(a => a.id);
                }
            }

            await run('DELETE FROM workflow_current_approvers WHERE request_id = $1', [requestId]);
            for (const uid of nextApprovers) {
                await run('INSERT INTO workflow_current_approvers (request_id, user_id, created_at) VALUES ($1, $2, CURRENT_TIMESTAMP)', [requestId, uid]);
            }

            // Notify next approvers
            for (const uid of nextApprovers) {
                const workflowService = require('./workflowService');
                await workflowService.sendNotification(
                    uid,
                    'workflow_pending',
                    '待审批通知',
                    `您有一个新的「${template.type === 'leave' ? '请假' : '审批'}」请求待处理`,
                    requestId
                );
            }

            return { status: 'pending', nextStep, nextApprovers, request };
        }
    }

    async updateAverageDuration(templateId) {
        try {
            const stats = await queryOne(`
                SELECT AVG(EXTRACT(EPOCH FROM (completed_at - created_at)) / 3600) as avg_hours
                FROM workflow_requests
                WHERE template_id = $1 AND status = 'approved' AND completed_at IS NOT NULL
            `, [templateId]);

            const avgHours = parseFloat(stats.avg_hours || 0);
            await run('UPDATE workflow_templates SET avg_duration_hours = $1 WHERE id = $2', [avgHours, templateId]);
        } catch (error) {
            console.error('[WorkflowEngine] Update stats error:', error);
        }
    }
}

module.exports = new WorkflowEngine();
