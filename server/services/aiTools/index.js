/**
 * AI 工具主入口
 * 聚合所有工具模块并提供统一的导出接口
 * 
 * 重构说明：
 * - 辅助函数已拆分到 utils/ 目录
 * - 权限控制拆分到 permissions.js
 * - 关键词匹配拆分到 keywords.js
 * - 工具按类别拆分到 tools/ 目录（渐进式迁移中）
 */

const { query, queryOne, run, isPostgres } = require('../../db');
const { v4: uuidv4 } = require('uuid');

// 导入辅助模块
const { cleanSummary, extractReportStructure, extractKeyMetrics } = require('./utils/metricsExtractor');
const { TOOL_PERMISSIONS, checkUserPermission } = require('./permissions');
const { KEYWORD_TOOL_MAPPING, matchKeywordTool } = require('./keywords');
const { generateMarkdownReport, generateHtmlReport } = require('./utils/reportGenerator');
const { dateColumn, currentDate, interval, ilike } = require('./utils/sqlCompat');

// 导入工具子模块（渐进式迁移）
const legacyTools = require('./legacy');
const taskTools = require('./tools/tasks');
const scheduleTools = require('./tools/schedules');
const equipmentTools = require('./tools/equipment');
const employeeTools = require('./tools/employees');
const workflowTools = require('./tools/workflow');
const announcementTools = require('./tools/announcements');
const documentTools = require('./tools/documents');
const obdTools = require('./tools/obd');
const systemTools = require('./tools/system');
const agentTools = require('./tools/agent');
const projectTools = require('./tools/projects');
const reportTools = require('./tools/reports');
const hrTools = require('./tools/hr');
const emailTools = require('./tools/email');
const financeTools = require('./tools/finance');

// 聚合所有工具
// 新模块优先（覆盖 legacy 中的同名工具）
const TOOLS = {
    ...legacyTools.TOOLS,
    ...taskTools,
    ...scheduleTools,
    ...equipmentTools,
    ...employeeTools,
    ...workflowTools,
    ...announcementTools,
    ...documentTools,
    ...obdTools,
    ...systemTools,
    ...agentTools,
    ...projectTools,
    ...reportTools,
    ...hrTools,
    ...emailTools,
    ...financeTools,
};

// 执行工具
// 短期缓存：避免同一会话内重复执行相同工具调用
const toolResultCache = new Map();
const CACHE_TTL = 30000; // 30秒缓存

const executeTool = async (toolName, params, userId, conversationId = null, options = {}) => {
    const tool = TOOLS[toolName];
    if (!tool) {
        return { success: false, message: `未知工具: ${toolName}` };
    }

    // 检查权限
    const requiredPermission = TOOL_PERMISSIONS[toolName];
    if (requiredPermission) {
        const hasPermission = await checkUserPermission(userId, requiredPermission);
        if (!hasPermission) {
            return { success: false, message: '您没有执行此操作的权限' };
        }
    }

    // [优化] 缓存查询类工具结果 (非写操作)
    const CACHEABLE_TOOLS = [
        'get_today_schedules', 'get_my_tasks', 'get_announcements',
        'get_documents_stats', 'get_document_insights', 'get_my_projects',
        'get_attendance_summary', 'get_party_members', 'get_budget_status'
    ];

    const cacheKey = `${toolName}:${userId}:${JSON.stringify(params)}`;
    if (CACHEABLE_TOOLS.includes(toolName) && !options.skipCache) {
        const cached = toolResultCache.get(cacheKey);
        if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
            console.log(`[Tool] Cache HIT for ${toolName}`);
            return { ...cached.result, cached: true };
        }
    }

    const result = await tool.execute(params, userId, { ...options, conversationId });

    // [优化] 保存到缓存
    if (CACHEABLE_TOOLS.includes(toolName) && result?.success !== false) {
        toolResultCache.set(cacheKey, { result, timestamp: Date.now() });
        // 清理过期缓存 (每100次执行清理一次)
        if (toolResultCache.size > 100) {
            const now = Date.now();
            for (const [key, val] of toolResultCache) {
                if (now - val.timestamp > CACHE_TTL) toolResultCache.delete(key);
            }
        }
    }

    // 记录工具调用到数据库（用于统计）
    try {
        await run(
            `INSERT INTO ai_tool_calls (id, conversation_id, user_id, tool_name, tool_params, result_summary, success, created_at) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`,
            [
                uuidv4(),
                conversationId,
                userId,
                toolName,
                JSON.stringify(params || {}),
                result?.summary?.substring(0, 200) || (result?.success ? 'success' : 'failed'),
                result?.success !== false
            ]
        );
    } catch (logError) {
        console.warn('[Tool Log] Failed to log tool call:', logError.message);
    }

    return result;
};

// 获取工具列表
const getToolList = () => {
    return Object.entries(TOOLS).map(([name, tool]) => ({
        name,
        description: tool.description,
        parameters: tool.parameters
    }));
};

module.exports = {
    TOOLS,
    TOOL_PERMISSIONS,
    matchKeywordTool,
    executeTool,
    getToolList,
    cleanSummary,
    extractReportStructure,
    extractKeyMetrics,
    // 导出辅助函数供子模块使用
    generateMarkdownReport,
    generateHtmlReport,
    dateColumn,
    currentDate,
    interval,
    ilike
};
