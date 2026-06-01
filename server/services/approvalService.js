/**
 * Approval Service - 审批服务
 * 管理敏感操作的审批流程 (已审批/通过/拒绝)
 */

const { v4: uuidv4 } = require('uuid');

// 简单的内存存储 (生产环境应换成 Redis 或 DB)
const pendingApprovals = new Map();

/**
 * 创建审批请求
 * @param {string} userId
 * @param {string} toolName
 * @param {object} params
 */
function createApprovalRequest(userId, toolName, params) {
    const id = uuidv4();
    const request = {
        id,
        userId,
        toolName,
        params,
        status: 'pending',
        created_at: new Date()
    };
    pendingApprovals.set(id, request);

    console.log(`[Approval] New request ${id} for ${toolName}`);
    return request;
}

/**
 * 获取审批请求
 */
function getApproval(id) {
    return pendingApprovals.get(id);
}

/**
 * 处理审批 (通过/拒绝)
 */
function handleApproval(id, action) { // action = 'approve' | 'reject'
    const request = pendingApprovals.get(id);
    if (!request) return null;

    request.status = action === 'approve' ? 'approved' : 'rejected';
    request.handled_at = new Date();

    // 如果是拒绝，可以清理
    // if (action === 'reject') pendingApprovals.delete(id);

    return request;
}

/**
 * 获取用户的所有待审批请求
 */
function getPendingApprovals(userId) {
    return Array.from(pendingApprovals.values()).filter(r => r.userId === userId && r.status === 'pending');
}

module.exports = {
    createApprovalRequest,
    getApproval,
    handleApproval,
    getPendingApprovals
};
