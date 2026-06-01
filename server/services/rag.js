/**
 * RAG 服务 - 使用 pgvector 实现
 */

const DB_TYPE = 'postgres';

// 使用 pgvector 实现
let ragImpl = null;
let ragAvailable = false;

try {
  ragImpl = require('./rag-pgvector');
  ragAvailable = true;
  console.log('📦 RAG: 使用 pgvector 实现');
} catch (e) {
  console.log('⚠️ RAG: 服务初始化失败 -', e.message);
  ragAvailable = false;
}

// 从配置服务导入函数（配置化的 RAG 触发规则）
const ragConfig = require('./ragConfig');
const { shouldUseRAG, extractKeywords, loadConfig: loadRagConfig } = ragConfig;

// 初始化时加载配置
loadRagConfig().catch(e => console.log('RAG 配置加载失败:', e.message));

// 统一导出接口
module.exports = {
  // RAG是否可用
  available: ragAvailable,

  // 初始化向量数据库
  initVectorDB: ragAvailable ? ragImpl.initVectorDB : async () => false,

  // 获取文本向量
  getEmbedding: ragAvailable ? ragImpl.getEmbedding : async () => null,

  // 索引所有文档
  indexAllDocuments: ragAvailable ? ragImpl.indexAllDocuments : async () => ({ success: false, error: 'RAG not available' }),

  // 索引单个文档 - P0优化：使用原始内容
  indexSingleDocument: async (docId) => {
    if (!ragAvailable) return { success: false, error: 'RAG not available' };

    // pgvector需要先查询文档信息，包含原始内容
    const db = require('../db');
    const doc = await db.queryOne(`
      SELECT d.id, d.title, d.content, d.original_content, d.tags, c.name as category_name
      FROM documents d
      LEFT JOIN categories c ON d.category_id = c.id
      WHERE d.id = $1
    `, [docId]);

    if (!doc) return { success: false, message: '文档不存在' };

    // P0: 传入原始内容
    return ragImpl.indexDocument(
      doc.id,
      doc.title,
      doc.content,
      doc.category_name || '',
      doc.tags || '',
      doc.original_content  // P0: 使用原始内容进行索引
    );
  },

  // 从索引删除文档
  removeFromIndex: async (docId) => {
    if (!ragAvailable) return { success: false, error: 'RAG not available' };

    try {
      const db = require('../db');
      await db.run('DELETE FROM document_embeddings WHERE document_id = $1', [docId]);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  // 语义搜索文档
  searchDocuments: async (queryText, topK = 10, userId = null, filters = {}) => {
    if (!ragAvailable) return { success: false, data: [] };

    await ragImpl.initVectorDB();

    let searchArg = queryText;
    // Construct search object with metadata
    if (userId || (filters && Object.keys(filters).length > 0)) {
      searchArg = {
        toString: () => queryText,
        userId: userId,
        filters: filters // Pass filters to pgvector
      };
    }

    const results = await ragImpl.vectorSearch(searchArg, topK);
    return {
      success: true,
      data: results.map(r => ({
        doc_id: r.doc_id,
        title: r.metadata?.title || '',
        chunk_text: r.chunk_text,
        category: r.metadata?.category || '',
        score: r.score
      }))
    };
  },

  // 混合搜索 (Real Hybrid: Vector + Keyword with RRF)
  hybridSearch: async (queryText, topK = 10) => {
    if (!ragAvailable) return [];

    await ragImpl.initVectorDB();
    const results = await ragImpl.hybridSearch(queryText, topK);
    return results.map(r => ({
      doc_id: r.doc_id,
      title: r.metadata?.title || '',
      chunk_text: r.chunk_text,
      category: r.metadata?.category || '',
      score: r.rrf_score // 返回 RRF score
    }));
  },

  // 获取相关上下文（用于RAG增强）
  getRelevantContext: async (question, topK = 6, userId = null) => {
    if (!ragAvailable) return null;

    if (!shouldUseRAG(question)) {
      console.log('RAG 跳过: 不符合触发条件');
      return null;
    }

    // 确保pgvector已初始化
    try {
      await ragImpl.initVectorDB();
    } catch (e) {
      console.log('RAG 初始化失败:', e.message);
    }

    let searchArg = question;
    if (userId) {
      searchArg = { toString: () => question, userId: userId };
    }

    const result = await ragImpl.getRelevantContext(searchArg, topK);

    if (!result || !result.context) {
      return null;
    }

    return result;
  },

  // 获取索引状态
  getIndexStatus: async () => {
    if (!ragAvailable) return { initialized: false, error: 'RAG not available', dbType: 'postgres' };

    try {
      const db = require('../db');

      // 获取索引分块数量
      const embeddingCount = await db.queryOne(
        'SELECT COUNT(*) as count FROM document_embeddings'
      );

      // 获取已索引文档数（去重）
      const indexedDocs = await db.queryOne(
        'SELECT COUNT(DISTINCT document_id) as count FROM document_embeddings'
      );

      // 获取文档统计
      const docStats = await db.queryOne(`
        SELECT 
          COUNT(*) as total,
          SUM(CASE WHEN content IS NOT NULL AND content != '' THEN 1 ELSE 0 END) as with_content,
          SUM(CASE WHEN file_path IS NOT NULL THEN 1 ELSE 0 END) as with_file
        FROM documents
      `);

      const totalDocs = parseInt(docStats?.total || 0);
      const docsWithContent = parseInt(docStats?.with_content || 0);
      const indexedDocsCount = parseInt(indexedDocs?.count || 0);
      const totalChunks = parseInt(embeddingCount?.count || 0);

      // 计算未索引文档数
      const notIndexedDocs = docsWithContent - indexedDocsCount;

      return {
        initialized: true,
        // 文档统计
        totalDocuments: totalDocs,
        documentsWithContent: docsWithContent,
        documentsWithFile: parseInt(docStats?.with_file || 0),
        // 索引统计
        indexedDocuments: indexedDocsCount,
        notIndexedDocuments: notIndexedDocs > 0 ? notIndexedDocs : 0,
        totalChunks: totalChunks,
        // 平均每文档分块数
        avgChunksPerDoc: indexedDocsCount > 0 ? Math.round(totalChunks / indexedDocsCount) : 0,
        // 索引覆盖率
        indexCoverage: docsWithContent > 0 ? Math.round((indexedDocsCount / docsWithContent) * 100) : 0,
        dbType: 'postgres'
      };
    } catch (error) {
      return { initialized: false, error: error.message, dbType: 'postgres' };
    }
  },

  // 辅助函数
  shouldUseRAG,
  extractKeywords,

  // 数据库类型标识
  dbType: DB_TYPE
};
