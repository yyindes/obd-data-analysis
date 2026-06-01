/**
 * Tool Retrieval Enhancement Service
 * 使用向量检索选择最相关的工具，减少 LLM 上下文长度
 */

const { query, run } = require('../db');

// Embedding API 配置
const OLLAMA_HOST = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';
const EMBEDDING_MODEL = process.env.EMBEDDING_MODEL || 'bge-m3';

// 工具 Embedding 缓存
let toolEmbeddingsCache = null;
let cacheTimestamp = 0;
const CACHE_TTL = 3600 * 1000; // 1小时

/**
 * 生成文本的 Embedding 向量
 */
async function generateEmbedding(text) {
    try {
        const fetch = (await import('node-fetch')).default;
        const response = await fetch(`${OLLAMA_HOST}/api/embed`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: EMBEDDING_MODEL,
                input: text
            })
        });

        if (!response.ok) {
            throw new Error(`Embedding API error: ${response.status}`);
        }

        const data = await response.json();
        return data.embeddings ? data.embeddings[0] : null;
    } catch (error) {
        console.error('[ToolRetrieval] Embedding generation failed:', error.message);
        return null;
    }
}

/**
 * 余弦相似度计算
 */
function cosineSimilarity(a, b) {
    if (!a || !b || a.length !== b.length) return 0;

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
        dotProduct += a[i] * b[i];
        normA += a[i] * a[i];
        normB += b[i] * b[i];
    }

    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * 初始化工具 Embedding 缓存
 * @param {Array} toolSchemas 工具 Schema 列表
 */
async function initializeToolEmbeddings(toolSchemas) {
    if (toolEmbeddingsCache && Date.now() - cacheTimestamp < CACHE_TTL) {
        console.log('[ToolRetrieval] Using cached tool embeddings');
        return toolEmbeddingsCache;
    }

    console.log(`[ToolRetrieval] Generating embeddings for ${toolSchemas.length} tools...`);
    const embeddings = [];

    for (const tool of toolSchemas) {
        // 组合工具名称和描述用于生成 Embedding
        const text = `${tool.name}: ${tool.description}`;
        const embedding = await generateEmbedding(text);

        embeddings.push({
            name: tool.name,
            description: tool.description,
            embedding,
            parameters: tool.parameters
        });
    }

    toolEmbeddingsCache = embeddings;
    cacheTimestamp = Date.now();

    const successCount = embeddings.filter(e => e.embedding).length;
    console.log(`[ToolRetrieval] ✅ Generated ${successCount}/${toolSchemas.length} tool embeddings`);

    return embeddings;
}

/**
 * 检索最相关的工具
 * @param {string} userQuery 用户查询
 * @param {Array} toolSchemas 工具 Schema 列表
 * @param {number} topK 返回数量
 * @returns {Array} 相关工具列表
 */
async function retrieveRelevantTools(userQuery, toolSchemas, topK = 10) {
    try {
        // 确保工具 Embedding 已初始化
        const toolEmbeddings = await initializeToolEmbeddings(toolSchemas);

        // 生成查询 Embedding
        const queryEmbedding = await generateEmbedding(userQuery);
        if (!queryEmbedding) {
            console.log('[ToolRetrieval] Query embedding failed, returning all tools');
            return toolSchemas.slice(0, topK);
        }

        // 计算相似度并排序
        const scored = toolEmbeddings
            .filter(t => t.embedding)
            .map(tool => ({
                ...tool,
                score: cosineSimilarity(queryEmbedding, tool.embedding)
            }))
            .sort((a, b) => b.score - a.score);

        // 返回 Top-K
        const relevantTools = scored.slice(0, topK);

        console.log(`[ToolRetrieval] Top ${topK} tools for "${userQuery.substring(0, 30)}...":`,
            relevantTools.map(t => `${t.name}(${t.score.toFixed(3)})`).join(', '));

        return relevantTools;
    } catch (error) {
        console.error('[ToolRetrieval] Retrieval failed:', error.message);
        return toolSchemas.slice(0, topK);
    }
}

/**
 * 获取精简的工具 Schema（仅包含最相关的工具）
 */
async function getFilteredToolSchemas(userQuery, fullSchemas, topK = 10) {
    const relevantTools = await retrieveRelevantTools(userQuery, fullSchemas, topK);

    // 返回完整的 Schema（包含 parameters）
    const toolNames = new Set(relevantTools.map(t => t.name));
    return fullSchemas.filter(s => toolNames.has(s.name));
}

/**
 * 预热工具 Embedding 缓存（启动时调用）
 */
async function warmupCache(toolSchemas) {
    console.log('[ToolRetrieval] Warming up tool embedding cache...');
    await initializeToolEmbeddings(toolSchemas);
}

/**
 * 清除缓存
 */
function clearCache() {
    toolEmbeddingsCache = null;
    cacheTimestamp = 0;
    console.log('[ToolRetrieval] Cache cleared');
}

/**
 * 获取缓存状态
 */
function getCacheStatus() {
    return {
        cached: !!toolEmbeddingsCache,
        toolCount: toolEmbeddingsCache?.length || 0,
        cacheAge: cacheTimestamp ? Math.floor((Date.now() - cacheTimestamp) / 1000) : null,
        ttlRemaining: cacheTimestamp ? Math.max(0, Math.floor((CACHE_TTL - (Date.now() - cacheTimestamp)) / 1000)) : 0
    };
}

module.exports = {
    generateEmbedding,
    retrieveRelevantTools,
    getFilteredToolSchemas,
    warmupCache,
    clearCache,
    getCacheStatus,
    initializeToolEmbeddings
};
