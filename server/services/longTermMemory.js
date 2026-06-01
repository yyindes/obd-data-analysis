/**
 * Long-term Memory Service
 * 用户长期记忆的向量化存储与检索
 * 支持跨会话的上下文记忆
 */

const { query, run } = require('../db');
const { getRedis } = require('../db/redis');

// Embedding API 配置
const OLLAMA_HOST = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';
const EMBEDDING_MODEL = process.env.EMBEDDING_MODEL || 'bge-m3';

/**
 * 生成文本的 Embedding 向量
 * @param {string} text 文本内容
 * @returns {Promise<number[]>} 向量数组
 */
async function generateEmbedding(text) {
    try {
        const response = await fetch(`${OLLAMA_HOST}/api/embeddings`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: EMBEDDING_MODEL,
                prompt: text
            })
        });

        if (!response.ok) {
            throw new Error(`Embedding API error: ${response.status}`);
        }

        const data = await response.json();
        return data.embedding;
    } catch (error) {
        console.error('[LongTermMemory] Embedding generation failed:', error.message);
        return null;
    }
}

/**
 * 保存用户长期记忆
 * @param {string} userId 用户ID
 * @param {string} content 记忆内容
 * @param {string} category 类别: preference, fact, summary, insight
 * @param {Object} metadata 额外元数据
 */
async function saveMemory(userId, content, category = 'fact', metadata = {}) {
    try {
        // 生成 Embedding
        const embedding = await generateEmbedding(content);
        if (!embedding) {
            console.warn('[LongTermMemory] No embedding generated, saving text only');
        }

        // 存入数据库
        const embeddingStr = embedding ? `[${embedding.join(',')}]` : null;

        await run(`
            INSERT INTO user_memories (user_id, content, category, embedding, metadata, created_at)
            VALUES ($1, $2, $3, $4::vector, $5, NOW())
        `, [
            userId,
            content,
            category,
            embeddingStr,
            JSON.stringify(metadata)
        ]);

        console.log(`[LongTermMemory] ✅ Saved memory for user ${userId}: ${content.substring(0, 50)}...`);

        // 清除 Redis 缓存
        const redis = getRedis();
        if (redis) {
            await redis.del(`user_memories:${userId}`);
        }

        return true;
    } catch (error) {
        console.error('[LongTermMemory] Save failed:', error.message);
        return false;
    }
}

/**
 * 语义检索用户记忆
 * @param {string} userId 用户ID
 * @param {string} queryText 查询文本
 * @param {number} topK 返回数量
 * @returns {Promise<Array>} 相关记忆列表
 */
async function searchMemories(userId, queryText, topK = 5) {
    try {
        // 生成查询向量
        const queryEmbedding = await generateEmbedding(queryText);
        if (!queryEmbedding) {
            // 回退到关键词搜索
            console.log('[LongTermMemory] Falling back to keyword search');
            return await searchByKeyword(userId, queryText, topK);
        }

        const embeddingStr = `[${queryEmbedding.join(',')}]`;

        // 向量相似度搜索
        const results = await query(`
            SELECT 
                id, content, category, metadata,
                1 - (embedding <=> $1::vector) as similarity,
                created_at
            FROM user_memories
            WHERE user_id = $2
            AND embedding IS NOT NULL
            ORDER BY embedding <=> $1::vector
            LIMIT $3
        `, [embeddingStr, userId, topK]);

        console.log(`[LongTermMemory] Found ${results.length} memories for user ${userId}`);
        return results;
    } catch (error) {
        console.error('[LongTermMemory] Search failed:', error.message);
        return [];
    }
}

/**
 * 关键词搜索（回退方案）
 */
async function searchByKeyword(userId, keyword, topK = 5) {
    try {
        const results = await query(`
            SELECT id, content, category, metadata, created_at
            FROM user_memories
            WHERE user_id = $1
            AND content ILIKE $2
            ORDER BY created_at DESC
            LIMIT $3
        `, [userId, `%${keyword}%`, topK]);
        return results;
    } catch (error) {
        console.error('[LongTermMemory] Keyword search failed:', error.message);
        return [];
    }
}

/**
 * 获取用户所有记忆（分类汇总）
 */
async function getAllMemories(userId, limit = 50) {
    try {
        const results = await query(`
            SELECT id, content, category, metadata, created_at
            FROM user_memories
            WHERE user_id = $1
            ORDER BY created_at DESC
            LIMIT $2
        `, [userId, limit]);

        // 按类别分组
        const grouped = {
            preference: [],
            fact: [],
            summary: [],
            insight: []
        };

        results.forEach(m => {
            if (grouped[m.category]) {
                grouped[m.category].push(m);
            }
        });

        return grouped;
    } catch (error) {
        console.error('[LongTermMemory] GetAll failed:', error.message);
        return { preference: [], fact: [], summary: [], insight: [] };
    }
}

/**
 * 删除记忆
 */
async function deleteMemory(memoryId, userId) {
    try {
        await run(`
            DELETE FROM user_memories 
            WHERE id = $1 AND user_id = $2
        `, [memoryId, userId]);
        return true;
    } catch (error) {
        console.error('[LongTermMemory] Delete failed:', error.message);
        return false;
    }
}

/**
 * 生成对话摘要并保存为长期记忆
 * @param {string} userId 用户ID
 * @param {Array} messages 对话消息列表
 */
async function saveConversationInsight(userId, messages, conversationTitle = '') {
    try {
        // 简单提取关键信息（实际可用 LLM 生成摘要）
        const userMessages = messages
            .filter(m => m.role === 'user')
            .map(m => m.content)
            .slice(-5);

        if (userMessages.length === 0) return false;

        const insight = `对话摘要 [${conversationTitle || new Date().toLocaleDateString()}]: ${userMessages.join(' | ')}`.substring(0, 500);

        return await saveMemory(userId, insight, 'summary', {
            type: 'conversation_summary',
            messageCount: messages.length
        });
    } catch (error) {
        console.error('[LongTermMemory] SaveInsight failed:', error.message);
        return false;
    }
}

/**
 * 初始化数据库表（如果不存在）
 */
async function initializeTable() {
    try {
        await run(`
            CREATE TABLE IF NOT EXISTS user_memories (
                id SERIAL PRIMARY KEY,
                user_id INTEGER NOT NULL,
                content TEXT NOT NULL,
                category VARCHAR(50) DEFAULT 'fact',
                embedding vector(1024),
                metadata JSONB DEFAULT '{}',
                created_at TIMESTAMP DEFAULT NOW(),
                CONSTRAINT fk_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        `);

        // 创建向量索引
        await run(`
            CREATE INDEX IF NOT EXISTS idx_user_memories_embedding 
            ON user_memories USING ivfflat (embedding vector_cosine_ops)
            WITH (lists = 100)
        `).catch(() => {
            // 索引可能已存在或向量列为空
            console.log('[LongTermMemory] Vector index creation skipped');
        });

        // 创建用户索引
        await run(`
            CREATE INDEX IF NOT EXISTS idx_user_memories_user_id 
            ON user_memories (user_id)
        `);

        console.log('[LongTermMemory] ✅ Table initialized');
        return true;
    } catch (error) {
        console.error('[LongTermMemory] Table init failed:', error.message);
        return false;
    }
}

module.exports = {
    generateEmbedding,
    saveMemory,
    searchMemories,
    getAllMemories,
    deleteMemory,
    saveConversationInsight,
    initializeTable
};
