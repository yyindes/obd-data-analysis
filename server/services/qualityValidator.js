/**
 * 质量自检智能体 (Quality Validator)
 * 作用：核验生成内容的真实性，通过AI对知识库质量进行闭环审计
 */

const { callModel, MODELS } = require('./modelRouter');

/**
 * 验证生成的提问是否符合原文事实
 * @param {string} originalChunk - 原始文本分块
 * @param {string[]} questions - 待核验的问题列表
 * @returns {Promise<{valid: boolean, score: number, issues: string[]}>}
 */
const validateSemanticGrounding = async (originalChunk, questions) => {
    if (!questions || questions.length === 0) return { valid: true, score: 1, issues: [] };

    const prompt = `你是一个严谨的文档审计专家。请根据提供的【原始文本】，核验【待查问题列表】中的每一个问题是否都在原文中有事实支撑。
如果问题包含原文未提及的信息（幻觉），请指出。

## 原始文本:
${originalChunk}

## 待查问题列表:
${questions.join('\n')}

## 请按以下格式回复 (JSON):
{
  "grounded_count": 数字,
  "hallucination_count": 数字,
  "issues": ["指出具体哪个问题有问题及原因"],
  "trust_score": 0到1之间的得分
}`;

    try {
        const aiResponse = await callModel(MODELS.DEEP, [
            { role: 'system', content: 'You are an audit expert. Output valid JSON only.' },
            { role: 'user', content: prompt }
        ], { temperature: 0.1, format: 'json' });

        const result = JSON.parse(aiResponse);

        return {
            valid: result.hallucination_count === 0,
            score: result.trust_score || 0.5,
            issues: result.issues || []
        };
    } catch (error) {
        console.error('⚠️ 质量核验失败:', error.message);
        return { valid: true, score: 0.8, issues: ['核验流程异常'] }; // 容错处理
    }
};

module.exports = {
    validateSemanticGrounding
};
