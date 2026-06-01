/**
 * 企业级官网操作日志中间件
 * 自动记录所有官网内容的增删改操作
 */

const db = require('../db');
const { v4: uuidv4 } = require('uuid');

/**
 * 创建日志记录
 */
async function logWebsiteAction(options) {
    const {
        module,       // banner/news/disclosure/page/message
        action,       // create/update/delete/batch_delete/publish/unpublish
        targetId,
        targetTitle,
        oldValue,
        newValue,
        changes,
        userId,
        userName,
        ipAddress,
        userAgent
    } = options;

    try {
        const id = uuidv4();
        await db.query(
            `INSERT INTO website_logs 
             (id, module, action, target_id, target_title, old_value, new_value, changes, user_id, user_name, ip_address, user_agent)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
            [
                id, module, action, targetId, targetTitle,
                oldValue ? JSON.stringify(oldValue) : null,
                newValue ? JSON.stringify(newValue) : null,
                changes,
                userId, userName, ipAddress, userAgent
            ]
        );
        return id;
    } catch (error) {
        console.error('[WebsiteLog] Failed to log action:', error);
        // 日志失败不应影响主业务
        return null;
    }
}

/**
 * Express中间件：注入日志记录器到req对象
 */
function websiteLoggerMiddleware(req, res, next) {
    // 获取用户信息
    const userId = req.user?.id;
    const userName = req.user?.real_name || req.user?.username || 'Unknown';
    const ipAddress = req.headers['x-forwarded-for'] || req.ip || req.connection.remoteAddress;
    const userAgent = req.headers['user-agent'];

    // 注入日志方法
    req.logWebsiteAction = async (module, action, options = {}) => {
        return logWebsiteAction({
            module,
            action,
            targetId: options.targetId,
            targetTitle: options.targetTitle,
            oldValue: options.oldValue,
            newValue: options.newValue,
            changes: options.changes,
            userId,
            userName,
            ipAddress,
            userAgent
        });
    };

    next();
}

/**
 * 生成变更摘要
 */
function generateChangeSummary(oldVal, newVal, fields = []) {
    if (!oldVal) return '创建内容';
    if (!newVal) return '删除内容';

    const changes = [];
    fields.forEach(field => {
        if (oldVal[field] !== newVal[field]) {
            changes.push(`${field}已更新`);
        }
    });

    return changes.length > 0 ? changes.join(', ') : '内容已更新';
}

/**
 * 获取日志列表
 */
async function getLogs(options = {}) {
    const {
        module,
        action,
        userId,
        page = 1,
        limit = 50,
        startDate,
        endDate
    } = options;

    let whereClause = '1=1';
    const params = [];

    if (module) {
        whereClause += ` AND module = $${params.length + 1}`;
        params.push(module);
    }
    if (action) {
        whereClause += ` AND action = $${params.length + 1}`;
        params.push(action);
    }
    if (userId) {
        whereClause += ` AND user_id = $${params.length + 1}`;
        params.push(userId);
    }
    if (startDate) {
        whereClause += ` AND created_at >= $${params.length + 1}`;
        params.push(startDate);
    }
    if (endDate) {
        whereClause += ` AND created_at <= $${params.length + 1}`;
        params.push(endDate);
    }

    const offset = (page - 1) * limit;

    const [logs, countResult] = await Promise.all([
        db.query(
            `SELECT * FROM website_logs WHERE ${whereClause} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
            [...params, limit, offset]
        ),
        db.queryOne(
            `SELECT COUNT(*) as total FROM website_logs WHERE ${whereClause}`,
            params
        )
    ]);

    return {
        data: logs,
        total: parseInt(countResult?.total || 0),
        page,
        limit,
        totalPages: Math.ceil((countResult?.total || 0) / limit)
    };
}

module.exports = {
    websiteLoggerMiddleware,
    logWebsiteAction,
    generateChangeSummary,
    getLogs
};
