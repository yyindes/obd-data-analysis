/**
 * Dynamic Watcher - 动态感知服务
 * 允许用户定义自定义监控规则
 */

const { query, run } = require('../db');
const { v4: uuidv4 } = require('uuid');

/**
 * 添加新规则
 */
async function addRule(userId, name, description, condition, actionType = 'notification', actionPayload = '{}') {
    const id = uuidv4();
    await run(`
        INSERT INTO watcher_rules (id, user_id, name, description, condition_script, action_type, action_payload)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
    `, [id, userId, name, description, condition, actionType, JSON.stringify(actionPayload)]);
    return id;
}

/**
 * 获取所有规则 (Admin/User UI用)
 */
async function getRules(userId) {
    // 简单起见，返回所有规则，或根据 userId 过滤
    if (userId) {
        return await query(`SELECT * FROM watcher_rules WHERE user_id = $1 ORDER BY created_at DESC`, [userId]);
    }
    return await query(`SELECT * FROM watcher_rules ORDER BY created_at DESC`);
}

/**
 * 删除规则
 */
async function deleteRule(id) {
    await run('DELETE FROM watcher_rules WHERE id = $1', [id]);
}

/**
 * 评估所有活跃规则
 * 被 watcherAgent 定期调用
 */
async function evaluateRules() {
    try {
        const rules = await query(`SELECT * FROM watcher_rules WHERE is_active = TRUE`);
        // console.log(`[Dynamic Watcher] Evaluating ${rules.length} rules...`); // 减少日志噪音

        // 获取系统上下文数据 (Context)
        const context = await getEvaluationContext();

        for (const rule of rules) {
            try {
                // ⚠️ 安全警告: eval 是危险的。
                // 生产环境应使用 vm2 或 isolated-vm。
                const conditionFunc = new Function('context', `return ${rule.condition_script}`);
                const isTriggered = conditionFunc(context);

                if (isTriggered) {
                    console.log(`⚡ [Dynamic Watcher] Rule triggered: ${rule.name}`);
                    await executeAction(rule, context);

                    // 更新触发时间
                    await run('UPDATE watcher_rules SET last_triggered_at = NOW() WHERE id = $1', [rule.id]);
                }
            } catch (err) {
                // console.error(`[Dynamic Watcher] Rule "${rule.name}" failed:`, err.message);
            }
        }
    } catch (error) {
        console.error('[Dynamic Watcher] Evaluation error:', error);
    }
}

/**
 * 获取评估所需的上下文数据
 */
async function getEvaluationContext() {
    const { queryOne } = require('../db');

    // 获取一些基础数据供规则使用
    const taskStats = await queryOne(`
        SELECT 
            COUNT(*) FILTER (WHERE status='pending') as pending_tasks,
            COUNT(*) FILTER (WHERE status='in_progress') as active_tasks
        FROM tasks
    `);

    const latestDoc = await queryOne(`SELECT title, created_at FROM documents ORDER BY created_at DESC LIMIT 1`);

    // 模拟的时间
    const now = new Date();

    return {
        tasks: {
            pending: parseInt(taskStats.pending_tasks || 0),
            active: parseInt(taskStats.active_tasks || 0)
        },
        latest_doc: latestDoc || {},
        time: {
            hour: now.getHours(),
            day: now.getDay()
        }
    };
}

/**
 * 执行规则定义的动作
 */
async function executeAction(rule, context) {
    if (rule.action_type === 'notification') {
        const payload = JSON.parse(rule.action_payload || '{}');
        const content = payload.message || `规则 "${rule.name}" 已触发！`;

        // 创建通知
        const { v4: uuidv4 } = require('uuid');
        // 检查是否最近已通知，避免刷屏 (简单防抖)
        /*
        const recent = await queryOne(`
            SELECT id FROM notifications 
            WHERE title = $1 AND created_at > NOW() - INTERVAL '1 hour'
        `, [`监控提醒: ${rule.name}`]);
        if (recent) return;
        */

        await run(`
            INSERT INTO notifications (id, user_id, type, title, content, created_at)
            VALUES ($1, $2, 'alert', $3, $4, NOW())
        `, [uuidv4(), rule.user_id, `监控提醒: ${rule.name}`, content]);
    }
}

module.exports = {
    addRule,
    getRules,
    deleteRule,
    evaluateRules
};
