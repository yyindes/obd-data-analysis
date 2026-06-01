/**
 * Memory Service (长期记忆服务)
 * 管理用户的长期记忆，支持 Semantic Search
 */

const { query, queryOne, run } = require('../db');
const { getEmbedding } = require('./rag'); // 复用 RAG 的 embedding 能力
const { v4: uuidv4 } = require('uuid');

// 添加记忆
async function addMemory(userId, content, category = 'fact', sourceSessionId = null) {
    try {
        // 1. 生成向量
        const embedding = await getEmbedding(content);
        if (!embedding) {
            throw new Error('Failed to generate embedding for memory');
        }

        const id = uuidv4();

        // 2. 存入数据库
        // 注意：pgvector 插入向量需要格式化为 [1,2,3] 字符串
        const embeddingStr = `[${embedding.join(',')}]`;

        await run(`
      INSERT INTO user_memories (id, user_id, content, category, embedding, source_session_id, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, NOW())
    `, [id, userId, content, category, embeddingStr, sourceSessionId]);

        console.log(`🧠 [Memory] Added: "${content}"`);
        return { success: true, id };

    } catch (error) {
        console.error('Add memory error:', error);
        return { success: false, error: error.message };
    }
}

// 检索记忆
async function searchMemories(userId, queryText, topK = 5) {
    try {
        // 1. 生成查询向量
        const embedding = await getEmbedding(queryText);
        if (!embedding) return [];

        const embeddingStr = `[${embedding.join(',')}]`;

        // 2. 向量检索
        const results = await query(`
      SELECT id, content, category, 1 - (embedding <=> $1) as score, created_at
      FROM user_memories
      WHERE user_id = $2
      ORDER BY embedding <=> $1
      LIMIT $3
    `, [embeddingStr, userId, topK]);

        // 过滤低分结果 (e.g. score > 0.6)
        return results.filter(r => r.score > 0.65).map(r => ({
            content: r.content,
            category: r.category,
            score: r.score,
            created_at: r.created_at
        }));

    } catch (error) {
        console.error('Search memories error:', error);
        return [];
    }
}

// 获取最近记忆 (用于上下文补充)
async function getRecentMemories(userId, limit = 5) {
    try {
        const results = await query(`
      SELECT content, category, created_at
      FROM user_memories
      WHERE user_id = $1
      ORDER BY created_at DESC
      LIMIT $2
    `, [userId, limit]);

        return results;
    } catch (error) {
        return [];
    }
}

module.exports = {
    addMemory,
    searchMemories,
    getRecentMemories
};
