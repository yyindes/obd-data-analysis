/**
 * Human-in-the-Loop 配置
 * 定义需要用户确认的敏感操作
 */

// 敏感工具列表 - 这些工具在执行前需要用户确认
const SENSITIVE_TOOLS = {
    // 发送类操作
    send_email: {
        reason: '即将发送邮件',
        confirmMessage: '确认发送邮件给 {to}？主题：{subject}',
        riskLevel: 'high'
    },

    // 删除类操作
    delete_document: {
        reason: '即将删除文档',
        confirmMessage: '确认删除文档 "{title}"？此操作不可撤销。',
        riskLevel: 'critical'
    },
    batch_delete_documents: {
        reason: '即将批量删除文档',
        confirmMessage: '确认删除 {count} 个文档？此操作不可撤销。',
        riskLevel: 'critical'
    },

    // 创建类操作（可能有成本）
    create_task: {
        reason: '即将创建任务',
        confirmMessage: '确认创建任务 "{title}"？',
        riskLevel: 'medium'
    },

    // 代码修改操作
    patch_code: {
        reason: '即将修改代码文件',
        confirmMessage: '确认修改文件 {filePath}？',
        riskLevel: 'critical'
    },
    create_new_tool: {
        reason: '即将创建新工具',
        confirmMessage: '确认创建工具 "{name}"？',
        riskLevel: 'high'
    },

    // 审批类操作
    approve_workflow: {
        reason: '即将审批工作流',
        confirmMessage: '确认审批此工作流？',
        riskLevel: 'high'
    },
    reject_workflow: {
        reason: '即将驳回工作流',
        confirmMessage: '确认驳回此工作流？',
        riskLevel: 'high'
    }
};

// 风险等级描述
const RISK_LEVELS = {
    low: { label: '低', color: 'green', autoApproveTimeout: 5000 },
    medium: { label: '中', color: 'yellow', autoApproveTimeout: 0 },
    high: { label: '高', color: 'orange', autoApproveTimeout: 0 },
    critical: { label: '严重', color: 'red', autoApproveTimeout: 0 }
};

/**
 * 检查工具是否需要用户确认
 * @param {string} toolName 工具名称
 * @returns {Object|null} 敏感信息对象，如果不需要确认则返回 null
 */
function checkSensitivity(toolName) {
    return SENSITIVE_TOOLS[toolName] || null;
}

/**
 * 格式化确认消息
 * @param {string} toolName 工具名称
 * @param {Object} params 工具参数
 */
function formatConfirmMessage(toolName, params) {
    const config = SENSITIVE_TOOLS[toolName];
    if (!config) return null;

    let message = config.confirmMessage;

    // 替换模板变量
    Object.entries(params || {}).forEach(([key, value]) => {
        message = message.replace(`{${key}}`, String(value));
    });

    return {
        toolName,
        reason: config.reason,
        message,
        riskLevel: config.riskLevel,
        riskInfo: RISK_LEVELS[config.riskLevel],
        params
    };
}

/**
 * 判断是否可以自动批准（低风险操作）
 */
function canAutoApprove(toolName) {
    const config = SENSITIVE_TOOLS[toolName];
    if (!config) return true; // 非敏感工具自动通过
    return config.riskLevel === 'low';
}

module.exports = {
    SENSITIVE_TOOLS,
    RISK_LEVELS,
    checkSensitivity,
    formatConfirmMessage,
    canAutoApprove
};
