/**
 * Watcher Agent (主动感知后台服务)
 * 职责：定期巡检数据，发现异常主动创建通知
 */

const { query, queryOne, run } = require('../db');
const { v4: uuidv4 } = require('uuid');
const { callModel, MODELS } = require('./modelRouter');
const taskRegistry = require('./taskRegistry');

// 巡检间隔 (毫秒) - 开发模式下 1分钟，生产环境可更长
const CHECK_INTERVAL = 60 * 1000;

let watcherTimer = null;

// 1. 智能文档巡检 (Knowledge Inspection)
async function inspectNewDocuments() {
    try {
        console.log('🔍 [Watcher] 正在巡检新文档...');

        // 查找尚未分析的最新文档 (排除已存在 insights 的)
        const newDoc = await queryOne(`
            SELECT d.id, d.title, d.content 
            FROM documents d
            LEFT JOIN document_insights di ON d.id::text = di.doc_id::text
            WHERE di.id IS NULL
            AND length(d.content) > 100 -- 忽略太短的测试文档
            ORDER BY d.created_at DESC
            LIMIT 1
        `);

        if (!newDoc) {
            // console.log('  - 暂无新文档需分析');
            return;
        }

        console.log(`🧠 [Watcher] 正在深度分析文档: ${newDoc.title}`);

        // 注册任务
        const taskId = taskRegistry.registerTask('doc_insight', newDoc.id, `Watcher深度分析: ${newDoc.title}`);

        // 构造分析 Prompt
        const prompt = `你是一个专业的业务数据分析师。请分析该文档内容，提取关键指标。
文档标题: ${newDoc.title}
文档内容(前3000字):
${newDoc.content.substring(0, 3000)}

请输出 JSON 格式，包含以下字段：
1. "summary": (字符串) 一句话摘要，重点包含核心问题或成绩。
2. "metrics": (对象) 提取的关键数值指标 (如: {"抽测数量": 120, "合格率": "95%", "处罚金额": 5000})。
3. "anomaly_score": (整数 0-100) 异常严重程度。0=正常, 100=极度严重(如大幅下降、严重超标)。
4. "key_findings": (字符串数组) 发现的3个关键点。

只输出 JSON，不要 Markdown 格式。`;

        // 调用大模型
        const resultStr = await callModel(MODELS.DEEP, [
            { role: 'system', content: 'You are a JSON extractor. Output valid JSON only.' },
            { role: 'user', content: prompt }
        ], { temperature: 0.1 });

        // 解析 JSON
        let analysis;
        try {
            const cleanJson = resultStr.replace(/```json|```/g, '').trim();
            analysis = JSON.parse(cleanJson);
        } catch (e) {
            console.error('JSON Parse failed:', e);
            analysis = { summary: '分析失败', anomaly_score: 0, metrics: {} };
        }

        // 存入数据库 (P1优化：存储结构化指标)
        await run(`
            INSERT INTO document_insights (id, doc_id, analysis_json, summary, anomaly_score, metrics, key_findings, created_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
        `, [
            uuidv4(),
            newDoc.id,
            analysis,
            analysis.summary,
            analysis.anomaly_score || 0,
            analysis.metrics ? JSON.stringify(analysis.metrics) : null,
            analysis.key_findings ? analysis.key_findings.join('\n') : null
        ]);

        console.log(`✅ [Watcher] 文档分析完成. 提取指标: ${Object.keys(analysis.metrics || {}).length} 个`);
        taskRegistry.completeTask(taskId, { anomaly_score: analysis.anomaly_score });

        // 异常报警 (分数 > 70)
        if (analysis.anomaly_score > 70) {
            const users = await query('SELECT id FROM users');
            for (const user of users) {
                await run(`
                    INSERT INTO notifications (id, user_id, type, title, content, data, created_at)
                    VALUES ($1, $2, 'report_insight', $3, $4, $5, NOW())
                `, [
                    uuidv4(),
                    user.id,
                    `🚨 异常预警: ${newDoc.title}`,
                    `系统监测到高风险指标 (异常分 ${analysis.anomaly_score}):\n${analysis.summary}`,
                    JSON.stringify({ doc_id: newDoc.id, level: 'critical' })
                ]);
            }
        }

    } catch (error) {
        console.error('Inspect documents error:', error);
        // 如果有 taskId 且在作用域内 (需调整代码结构以访问 taskId，这里简化处理，实际应在 catch 中拿到 taskId)
    }
}

// 启动 Watcher
function startWatcher() {
    if (watcherTimer) return;

    console.log('👁️ [Watcher Agent] 启动主动感知后台服务...');

    // 安全执行函数 - 确保任务失败不会影响进程
    const safeExecute = async (fn, name) => {
        try {
            await fn();
        } catch (e) {
            console.error(`[Watcher] ${name} 执行失败:`, e.message);
        }
    };

    // 立即执行一次
    safeExecute(inspectNewDocuments, 'inspectNewDocuments');

    // 定时执行
    watcherTimer = setInterval(async () => {
        await safeExecute(inspectNewDocuments, 'inspectNewDocuments');

        // 动态规则评估
        try {
            const { evaluateRules } = require('./dynamicWatcher');
            if (evaluateRules) {
                await safeExecute(evaluateRules, 'evaluateRules');
            }
        } catch (e) {
            // dynamicWatcher 模块可能不存在，静默忽略
        }
    }, CHECK_INTERVAL);
}

function stopWatcher() {
    if (watcherTimer) {
        clearInterval(watcherTimer);
        watcherTimer = null;
        console.log('🛑 [Watcher Agent] 停止运行');
    }
}

module.exports = {
    startWatcher,
    stopWatcher
};
