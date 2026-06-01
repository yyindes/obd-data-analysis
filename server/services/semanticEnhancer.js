/**
 * 语义增强服务 (Semantic Enhancer)
 * 作用：为文档分块生成假设性提问 (Hypothetical Questions)，提升检索匹配度
 */

const { callModel, MODELS } = require('./modelRouter');

/**
 * 为文本块生成预测性问题
 * @param {string} chunk - 文本块内容
 * @param {string} title - 文档标题（提供上下文）
 * @returns {Promise<string[]>} 生成的问题列表
 */
const generateHypotheticalQuestions = async (chunk, title = '') => {
    if (!chunk || chunk.length < 50) return [];

    const prompt = `你是一个知识库优化专家。请阅读以下文档分块，并提出3个用户可能会针对这段内容提出的【具体问题】。
这些问题应该能被这段文字直接回答。请直接输出问题，每行一个，不要包含序号或多余的解释。

## 文档标题: ${title}
## 内容片段:
${chunk}

## 预测问题:`;

    try {
        const aiResponse = await callModel(MODELS.DEEP, [
            { role: 'system', content: 'You are a knowledge expert. Generate questions based on the text.' },
            { role: 'user', content: prompt }
        ], { temperature: 0.3 });

        // 清理并分割结果
        const questions = aiResponse
            .split('\n')
            .map(q => q.replace(/^\d+[\.、\s]*/, '').trim()) // 移除可能的序号
            .filter(q => q.length > 5 && q.endsWith('？') || q.endsWith('?'));

        return questions.slice(0, 5); // 最多保留5个
    } catch (error) {
        console.error('⚠️ 语义增强失败:', error.message);
        return [];
    }
};

module.exports = {
    generateHypotheticalQuestions
};
