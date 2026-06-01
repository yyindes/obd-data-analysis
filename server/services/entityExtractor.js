/**
 * 实体抽取服务
 * 从文档分块中提取核心实体（地点、标准、车辆类型等）
 */

const { callModel, MODELS } = require('./modelRouter');

/**
 * 从文本块中提取实体
 */
async function extractEntities(text, title = '') {
    if (!text || text.length < 50) return [];

    const prompt = `你是一个知识图谱专家。请从以下文档片段中提取核心实体。
文档标题: ${title}
片段内容:
${text.substring(0, 2000)}

提取要求：
1. 提取核心实体，如：具体的地区名、排放标准编号(如国六)、车辆具体类别(如重型柴油车)、具体的指标项名称。
2. 每个实体必须包含：名称(name)、类型(type: 地点/标准/车辆/指标/其他)、上下文(context: 包含实体的核心短句)。
3. 只输出 JSON 数组，格式如下：
[{"name": "成都市", "type": "地点", "context": "成都市机动车保有量持续增长"}, ...]

不要输出 Markdown，只输出原始 JSON。如果没找到，输出 []。`;

    try {
        const response = await callModel(MODELS.FAST, [
            { role: 'system', content: 'You are a technical entity extractor. Output JSON arrays only.' },
            { role: 'user', content: prompt }
        ], { temperature: 0.1 });

        const cleanJson = response.replace(/```json|```/g, '').trim();
        const entities = JSON.parse(cleanJson);

        return Array.isArray(entities) ? entities : [];
    } catch (e) {
        console.error('[EntityExtractor] Failed to extract entities:', e.message);
        return [];
    }
}

module.exports = {
    extractEntities
};
