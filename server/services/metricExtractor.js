/**
 * 指标提取服务 (Metric Extraction Service)
 * 利用 AI 从非结构化文本中提取结构化指标（数值、单位、时间等）
 */
const { callModel, MODELS } = require('./modelRouter');

/**
 * 从文本中提取指标
 * @param {string} text - 待处理文本
 * @param {string} title - 文档标题（辅助确定时间周期）
 * @returns {Promise<Array>} 指标对象数组
 */
async function extractMetrics(text, title = '') {
    try {
        // 如果文本太短或没有数字，跳过
        if (!text || text.length < 20 || !/\d/.test(text)) {
            return [];
        }

        const prompt = `你是一个数据分析专家。请从以下文本片段中提取【关键数值指标】。
文本主要关于：${title}

请以 JSON 数组格式输出，每个对象包含：
- "metric_name": 指标名称（如：机动车保有量、查处违规数、PM2.5浓度等）
- "metric_value": 纯数值（浮点数或整数，如果是万或亿，请转换为原始数字，如 "1.5万" 变为 15000）
- "unit": 单位（如：辆、支、微克/立方米、% 等）
- "time_period": 该指标所属的时间周期（如：2025年第4期、10月27日等）
- "raw_context": 该指标所在的简短原文（不超过30字）

要求：
1. 只提取确定的数值指标。
2. 保持数据精准，不要四舍五入。
3. 如果指标包含同比/环比，请作为单独的指标提取，名称前缀加“同比-”或“环比-”。
4. 输出必须是合法的 JSON 数组，严禁任何解释性文字。

待处理文本:
"""
${text}
"""

JSON 输出:`;

        const resultText = await callModel(MODELS.DEEP, [
            { role: 'system', content: 'You are a data extraction specialist. Output valid JSON array only.' },
            { role: 'user', content: prompt }
        ], { temperature: 0.1 });

        // 尝试解析 JSON
        try {
            // 处理 AI 可能输出的 Markdown 代码块
            const jsonStr = resultText.replace(/```json\n?|\n?```/g, '').trim();
            const metrics = JSON.parse(jsonStr);

            if (Array.isArray(metrics)) {
                // 简单清洗和过滤
                return metrics.filter(m => m.metric_name && (m.metric_value !== undefined && m.metric_value !== null));
            }
        } catch (parseError) {
            console.warn(`[MetricExtractor] JSON解析失败: ${parseError.message}, 原始文本: ${resultText.substring(0, 100)}...`);
        }

        return [];
    } catch (error) {
        console.error(`[MetricExtractor] 提取错误: ${error.message}`);
        return [];
    }
}

/**
 * 批量保存指标到数据库
 */
async function saveMetrics(pool, docId, metrics) {
    if (!metrics || metrics.length === 0) return;

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        for (const m of metrics) {
            await client.query(`
        INSERT INTO document_metrics (document_id, metric_name, metric_value, unit, time_period, raw_context)
        VALUES ($1, $2, $3, $4, $5, $6)
      `, [
                docId,
                m.metric_name,
                m.metric_value,
                m.unit || '',
                m.time_period || '',
                m.raw_context || ''
            ]);
        }

        await client.query('COMMIT');
        console.log(`[MetricExtractor] 成功为文档 ${docId} 存储了 ${metrics.length} 个结构化指标`);
    } catch (e) {
        await client.query('ROLLBACK');
        console.error(`[MetricExtractor] 保存指标失败: ${e.message}`);
    } finally {
        client.release();
    }
}

module.exports = {
    extractMetrics,
    saveMetrics
};
