/**
 * 记忆智能体服务 (MemoryAgent Service)
 * 处理对话历史的持久化与高速缓存（Redis + Postgres）
 */
const { getRedis } = require('../db/redis');
const { query, run } = require('../db');
const { v4: uuidv4 } = require('uuid');

const CACHE_TTL = 3600; // 1小时缓存

/**
 * 获取对话历史
 * @param {string} conversationId - 对话ID
 * @param {number} limit - 最近消息数量
 * @returns {Promise<Array>} 消息数组
 */
async function getHistory(conversationId, limit = 10) {
    if (!conversationId) return [];

    const redis = getRedis();
    const cacheKey = `chat_memory:${conversationId}`;

    // 1. 尝试从 Redis 获取 (L1 Cache)
    if (redis) {
        try {
            const cached = await redis.lrange(cacheKey, 0, limit - 1);
            if (cached && cached.length > 0) {
                console.log(`[MemoryAgent] 从 Redis 命中历史记录: ${conversationId}`);
                return cached.map(c => JSON.parse(c)).reverse();
            }
        } catch (e) {
            console.warn(`[MemoryAgent] Redis 读取失败: ${e.message}`);
        }
    }

    // 2. 回退到 Postgres (L2 Persistent)
    console.log(`[MemoryAgent] 从 Postgres 读取历史记录: ${conversationId}`);
    const sql = `
    SELECT role, content, tool_call as "toolCall"
    FROM ai_messages 
    WHERE conversation_id = $1 
    ORDER BY created_at DESC 
    LIMIT $2
  `;
    const rows = await query(sql, [conversationId, limit]);
    const history = rows.reverse();

    // 3. 异步回填到 Redis
    if (redis && history.length > 0) {
        const pipeline = redis.pipeline();
        pipeline.del(cacheKey);
        history.forEach(m => pipeline.rpush(cacheKey, JSON.stringify(m)));
        pipeline.expire(cacheKey, CACHE_TTL);
        pipeline.exec().catch(err => console.error('[MemoryAgent] Redis 回填失败', err));
    }

    return history;
}

/**
 * 保存并缓存单条消息
 */
async function saveMessage(conversationId, messageObj) {
    if (!conversationId) return;

    const { role, content, toolCall = null } = messageObj;

    // 1. 持久化到 Postgres
    try {
        const msgId = uuidv4();
        await run(
            'INSERT INTO ai_messages (id, conversation_id, role, content, tool_call, created_at) VALUES ($1, $2, $3, $4, $5, NOW())',
            [msgId, conversationId, role, content, toolCall ? JSON.stringify(toolCall) : null]
        );
    } catch (e) {
        console.error('[MemoryAgent] Postgres 保存失败:', e.message);
    }

    // 2. 更新 Redis 缓存
    const redis = getRedis();
    if (redis) {
        const cacheKey = `chat_memory:${conversationId}`;
        try {
            // 在头部插入新消息（逻辑上是追加到列表末尾，用 rpush 配合 lrange 0 -1）
            await redis.lpush(cacheKey, JSON.stringify(messageObj));
            await redis.ltrim(cacheKey, 0, 49); // 仅保留最近 50 条在缓存
            await redis.expire(cacheKey, CACHE_TTL);
        } catch (e) {
            console.warn('[MemoryAgent] Redis 缓存更新失败:', e.message);
        }
    }
}

/**
 * 更新对话元数据 (Last Message, Title)
 */
async function updateConversationMeta(conversationId, lastMessageText) {
    if (!conversationId) return;

    const titleCandidate = lastMessageText.substring(0, 30);
    const lastMessagePreview = lastMessageText.substring(0, 50);

    await run(
        `UPDATE ai_conversations 
     SET title = CASE WHEN title IN ('新对话', 'New Conversation') THEN $1 ELSE title END,
         last_message = $2,
         updated_at = NOW() 
     WHERE id = $3`,
        [titleCandidate, lastMessagePreview, conversationId]
    );
}

/**
 * 保存对话摘要
 */
async function saveSummary(conversationId, summary) {
    if (!conversationId) return;
    await run(
        'UPDATE ai_conversations SET summary = $1, updated_at = NOW() WHERE id = $2',
        [summary, conversationId]
    );
}

/**
 * 获取对话摘要
 */
async function getSummary(conversationId) {
    if (!conversationId) return null;
    const rows = await query('SELECT summary FROM ai_conversations WHERE id = $1', [conversationId]);
    return rows.length > 0 ? rows[0].summary : null;
}

module.exports = {
    getHistory,
    saveMessage,
    updateConversationMeta,
    saveSummary,
    getSummary
};
