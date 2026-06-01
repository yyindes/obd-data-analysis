/**
 * pgvector RAG 服务
 * 使用 PostgreSQL + pgvector 进行向量检索
 */

const { Pool } = require('pg');
const { v4: uuidv4 } = require('uuid');
const fetch = require('node-fetch');

let OLLAMA_BASE_URL = process.env.OLLAMA_URL || process.env.OLLAMA_HOST || 'http://localhost:11434';
if (!OLLAMA_BASE_URL.startsWith('http')) {
  OLLAMA_BASE_URL = `http://${OLLAMA_BASE_URL}`;
}
const EMBEDDING_MODEL = process.env.EMBEDDING_MODEL || 'bge-m3';
const EMBEDDING_DIM = 1024; // bge-m3 维度

// RAG配置
const RAG_CONFIG = {
  chunkSize: 1500, // 增加分块大小以容纳更多上下文（bge-m3支持长文本）
  chunkOverlap: 200,
  topK: 15,        // 增加检索候选数量
  minScore: 0.15,  // 稍微提高阈值以过滤低质量匹配
  contextTopK: 8   // 提供更多相关片段给AI
};

let pool = null;


/**
 * 初始化数据库连接
 */
async function initVectorDB() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.log('⚠️ pgvector: DATABASE_URL未设置，跳过初始化');
    return false;
  }

  try {
    pool = new Pool({ connectionString, max: 10 });
    const client = await pool.connect();

    // 验证pgvector扩展
    await client.query('SELECT 1 FROM pg_extension WHERE extname = $1', ['vector']);
    client.release();

    console.log('✅ pgvector向量数据库连接成功');

    // [Optimization Phase 2] Dynamic HNSW Indexing
    // Check data volume and apply high-performance index if needed
    checkAndOptimizeIndex(client).catch(e => console.error('⚠️ Index Optimization Failed:', e.message));

    return true;
  } catch (error) {
    console.error('❌ pgvector初始化失败:', error.message);
    return false;
  }
}

/**
 * 动态索引优化 (HNSW)
 * 当数据量突破 10,000 时，自动创建 HNSW 索引以提升检索速度
 */
async function checkAndOptimizeIndex(client) {
  try {
    const res = await client.query('SELECT COUNT(*) FROM document_embeddings');
    const count = parseInt(res.rows[0].count);
    console.log(`📊 当前向量数据量: ${count}`);

    if (count > 10000) {
      // Check if HNSW index exists
      const idxCheck = await client.query(`
        SELECT 1 FROM pg_indexes 
        WHERE tablename = 'document_embeddings' 
        AND indexname = 'idx_embeddings_hnsw'
      `);

      if (idxCheck.rowCount === 0) {
        console.log('🚀 [Index Ops] 数据量 > 10k，正在升级 HNSW 索引 (这可能需要几分钟)...');
        // m=16, ef_construction=64 is a balanced config for 10k-100k rows
        await client.query(`
          CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_embeddings_hnsw 
          ON document_embeddings 
          USING hnsw (embedding vector_cosine_ops) 
          WITH (m = 16, ef_construction = 64);
        `);
        console.log('✅ HNSW 索引创建完成');
      }
    }
  } catch (e) {
    // Ignore concurrency errors or if index already exists
    if (!e.message.includes('already exists')) {
      console.warn('索引优化检查跳过:', e.message);
    }
  }
}

/**
 * 获取文本向量
 */
async function getEmbedding(text) {
  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/embed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: EMBEDDING_MODEL, input: text }) // 注意：api/embed 使用 'input' 而不是 'prompt'
    });

    if (!response.ok) {
      throw new Error(`Embedding API错误: ${response.status}`);
    }

    const data = await response.json();
    // /api/embed 返回的是数组 embeddings: [[]]
    return data.embeddings ? data.embeddings[0] : null;
  } catch (error) {
    console.error('获取向量失败:', error.message);
    return null;
  }
}

/**
 * 智能分块
 */
/**
 * 智能分块 - Markdown感知与上下文保留
 * P1优化：保留章节标题作为上下文，提升检索准确度
 */
function chunkText(text, chunkSize = RAG_CONFIG.chunkSize, overlap = RAG_CONFIG.chunkOverlap) {
  if (!text) return [];

  const chunks = [];

  // 1. 预处理：按Markdown标题切分章节
  // 匹配行首的 # 标题
  const lines = text.split('\n');
  const sections = [];
  let currentSection = { title: '', content: [] };

  for (const line of lines) {
    if (/^#{1,6}\s/.test(line)) {
      // 遇到新标题，保存旧章节
      if (currentSection.content.length > 0 || currentSection.title) {
        sections.push(currentSection);
      }
      currentSection = { title: line.trim(), content: [] };
    } else {
      currentSection.content.push(line);
    }
  }
  // 保存最后一个章节
  if (currentSection.content.length > 0 || currentSection.title) {
    sections.push(currentSection);
  }

  // 2. 对每个章节进行分块处理
  for (const section of sections) {
    const sectionText = section.content.join('\n').trim();
    if (!sectionText) continue; // 跳过只有标题没内容的章节

    // 如果章节内容很短（小于块大小），直接作为一个块，并保留标题
    if (sectionText.length + section.title.length < chunkSize) {
      const fullChunk = section.title
        ? `${section.title}\n\n${sectionText}`
        : sectionText;
      chunks.push(fullChunk);
      continue;
    }

    // 3. 按段落分块，同时保护Markdown表格
    // 如果章节内容长，需要按段落切分
    const paragraphs = sectionText.split(/\n\n+/).filter(p => p.trim());
    let currentChunk = '';
    let tableHeader = ''; // 暂存表格头

    // 在每个分块前加上章节标题作为上下文
    const contextPrefix = section.title ? `${section.title}\n\n` : '';

    for (const para of paragraphs) {
      // 表格检测逻辑
      const isTableLine = para.trim().startsWith('|') && para.includes('|');

      // 如果是表格的开始（通常包含 header separator |---|）
      if (isTableLine && para.includes('---')) {
        // 尝试提取表头（上一行或者当前行如果是紧凑表格）
        // 简单策略：如果para本身就是整个表格块（因split分开），则尝试提取前两行
        const lines = para.split('\n');
        if (lines.length >= 2 && lines[1].includes('---')) {
          tableHeader = lines.slice(0, 2).join('\n');
        }
      } else if (!isTableLine) {
        // 遇到非表格内容，清空表头缓存
        tableHeader = '';
      }

      // 预估当前块长度
      const predictedLength = contextPrefix.length + currentChunk.length + para.length;

      if (predictedLength > chunkSize && currentChunk.length > 0) {
        // 当前块已满，推入数组
        chunks.push((contextPrefix + currentChunk).trim());

        // 开启新块
        // 关键优化：如果正在处理表格（tableHeader不为空），则在新块开头重复表头！
        let newChunkStart = '';
        if (tableHeader && isTableLine) {
          newChunkStart = tableHeader + '\n' + para; // 强行加上表头
        } else {
          // 普通重叠逻辑
          const overlapText = currentChunk.slice(-overlap);
          // 避免重叠部分切断了之前的表格头导致混乱，这里做一个简单处理：
          // 如果重叠部分看起来像表格行但没有头，可能需要小心。
          // 简单起见，我们信任 overlap logic，但 tableHeader 逻辑更优先
          newChunkStart = overlapText + '\n\n' + para;
        }
        currentChunk = newChunkStart;

      } else {
        currentChunk += (currentChunk ? '\n\n' : '') + para;
      }
    }

    // 处理最后一个分块
    if (currentChunk.trim()) {
      chunks.push((contextPrefix + currentChunk).trim());
    }
  }

  // 兜底：如果上述逻辑没有生成任何块（极少情况），回退到简单分块
  if (chunks.length === 0 && text.trim()) {
    return [text.trim()];
  }

  return chunks;
}

/**
 * 索引单个文档到pgvector
 * P0优化：使用original_content进行索引，确保100%原文匹配
 */
async function indexDocument(docId, title, content, category = '', tags = '', originalContent = null) {
  if (!pool) return { success: false, error: 'pgvector未初始化' };

  try {
    const { generateHypotheticalQuestions } = require('./semanticEnhancer');
    const { validateSemanticGrounding } = require('./qualityValidator');
    const { discoverLinks } = require('./knowledgeLinker');
    const { extractMetrics, saveMetrics } = require('./metricExtractor');

    // P0: 优先使用原始内容进行索引
    const indexContent = originalContent || content;

    const fullText = `标题：${title}
分类：${category}
标签：${tags}

${indexContent}`;
    const chunks = chunkText(fullText);

    // 删除旧的嵌入
    await pool.query('DELETE FROM document_embeddings WHERE document_id = $1', [docId]);

    // 4. 彻底删除旧指标
    await pool.query('DELETE FROM document_metrics WHERE document_id = $1', [docId]);

    // 插入新的嵌入并提取指标
    // [Optimization] 并发处理分块 (利用 Ollama OLLAMA_NUM_PARALLEL)
    const CONCURRENCY = 4;
    for (let i = 0; i < chunks.length; i += CONCURRENCY) {
      const batch = chunks.slice(i, i + CONCURRENCY);
      console.log(`  🚀 并行处理分块 batch ${Math.floor(i / CONCURRENCY) + 1}/${Math.ceil(chunks.length / CONCURRENCY)}...`);

      await Promise.all(batch.map(async (chunk, batchIndex) => {
        const globalIndex = i + batchIndex;

        // 1. 索引原始文本块
        const embedding = await getEmbedding(chunk);
        if (embedding) {
          // [Validation] P2: Watchdog for Vector Dimension
          if (embedding.length !== 1024) {
            console.error(`❌ [Vector Watchdog] Dimension Mismatch! Expected 1024, got ${embedding.length}. Model: ${EMBEDDING_MODEL}`);
            return; // Skip this chunk to prevent dirty data
          }

          const vectorStr = `[${embedding.join(',')}]`;
          await pool.query(`
            INSERT INTO document_embeddings (id, document_id, chunk_index, chunk_text, embedding, metadata)
            VALUES ($1, $2, $3, $4, $5::vector, $6)
          `, [
            uuidv4(),
            docId,
            globalIndex,
            chunk,
            vectorStr,
            JSON.stringify({ title, category, tags, type: 'original', isOriginal: !!originalContent })
          ]);
        }

        // **新增: 结构化指标提取**
        // console.log(`  📊 正在从分块 ${globalIndex} 提取结构化指标...`);
        const metrics = await extractMetrics(chunk, title);
        if (metrics && metrics.length > 0) {
          await saveMetrics(pool, docId, metrics);
        }
      }));
    }

    // [Optimization Phase 3] Async Enhancement
    // 仅保留基础索引（原文+指标），耗时任务移交队列
    try {
      const enhancementQueue = require('./enhancementQueue');
      // 不等待队列结果，直接返回
      enhancementQueue.addToQueue(docId, title).catch(e => console.error('Enqueue failed:', e));
      console.log(`✅ [Async] 文档 [${title}] 基础索引完成，已加入增强队列`);
    } catch (qErr) {
      console.warn('Enhancement Queue not available:', qErr.message);
    }

    return { success: true, chunks: chunks.length };
  } catch (error) {
    console.error('索引文档失败:', error.message);
    return { success: false, error: error.message };
  }
}

/**
 * 异步文档增强 (被 Enhancement Queue 调用)
 * 执行耗时任务：1. 假设性问题生成 2. 全文摘要 3. 深度指标提取
 */
async function enhanceDocument(docId, progressCallback) {
  if (!pool) throw new Error('DB pool not initialized');

  const { generateHypotheticalQuestions } = require('./semanticEnhancer');
  const { validateSemanticGrounding } = require('./qualityValidator');
  const { discoverLinks } = require('./knowledgeLinker');
  // const { extractMetrics, saveMetrics } = require('./metricExtractor'); // Metric is fast, kept in sync or move here? User logic said Async Enhancement.

  console.log(`🚀 [Enhancer] 开始处理文档: ${docId}`);

  // 1. 获取所有原文分块
  const res = await pool.query(`
        SELECT chunk_index, chunk_text, metadata 
        FROM document_embeddings 
        WHERE document_id = $1 AND (metadata->>'type' = 'original' OR metadata->>'type' IS NULL)
        ORDER BY chunk_index ASC
    `, [docId]);

  const chunks = res.rows;
  const totalOps = chunks.length + 1; // chunks + summary
  let completedOps = 0;

  // 2. 遍历分块生成假设性问题
  const CONCURRENCY = 1; // Keep it strict 1 for background
  for (let i = 0; i < chunks.length; i += CONCURRENCY) {
    const batch = chunks.slice(i, i + CONCURRENCY);

    await Promise.all(batch.map(async (row) => {
      const { chunk_text, chunk_index, metadata } = row;
      const title = metadata?.title || 'Unknown';
      const category = metadata?.category || '';
      const tags = metadata?.tags || '';

      // 仅对长文本生成问题
      if (chunk_text.length > 50) {
        const questions = await generateHypotheticalQuestions(chunk_text, title);

        // 质量自检
        const valResult = await validateSemanticGrounding(chunk_text, questions);

        for (const question of questions) {
          const qEmbedding = await getEmbedding(question);
          if (qEmbedding) {
            const qVectorStr = `[${qEmbedding.join(',')}]`;
            await pool.query(`
                            INSERT INTO document_embeddings (id, document_id, chunk_index, chunk_text, embedding, metadata)
                            VALUES ($1, $2, $3, $4, $5::vector, $6)
                          `, [
              uuidv4(),
              docId,
              chunk_index,
              question,
              qVectorStr,
              JSON.stringify({
                title, category, tags,
                type: 'question',
                original_chunk_index: chunk_index,
                trust_score: valResult.score,
                validation_issues: valResult.issues
              })
            ]);
          }
        }
      }
    }));

    completedOps += batch.length;
    if (progressCallback) progressCallback(Math.round((completedOps / totalOps) * 80));
  }

  // 3. 生成全文摘要
  console.log(`  📝 [Enhancer] 生成全文摘要...`);
  // Reconstruct partial full text for summary (limit to 5000 chars)
  const fullContent = chunks.map(c => c.chunk_text).join('\n').substring(0, 5000);
  const firstMeta = chunks[0]?.metadata || {};
  const title = firstMeta.title || 'Unknown';

  const summaryPrompt = `请为以下文档生成一个简洁的摘要（包含核心主题、涉及的具体领域和关键数据点），用于向量搜索索引：\n\n标题: ${title}\n内容: ${fullContent}`;

  try {
    const { callLLM } = require('./reactAgent');
    const summary = await callLLM([{ role: 'user', content: summaryPrompt }], { temperature: 0.1 });

    if (summary) {
      const sEmbedding = await getEmbedding(`摘要：${summary}`);
      if (sEmbedding) {
        await pool.query(`
                    INSERT INTO document_embeddings (id, document_id, chunk_index, chunk_text, embedding, metadata)
                    VALUES ($1, $2, $3, $4, $5::vector, $6)
                `, [
          uuidv4(),
          docId,
          -1,
          `[文档概要] ${summary}`,
          `[${sEmbedding.join(',')}]`,
          JSON.stringify({ title, category: firstMeta.category, tags: firstMeta.tags, type: 'summary' })
        ]);
      }
    }
  } catch (err) {
    console.error('[Enhancer] 摘要生成失败:', err.message);
  }

  if (progressCallback) progressCallback(90);

  // 4. 触发深度知识关联 (Deep Linking)
  await discoverLinks(docId, title, fullContent, firstMeta.category || '').catch(e => console.warn('Linker warn:', e.message));

  return { success: true };
}

/**
 * 向量相似度搜索
 */
async function vectorSearch(queryText, topK = RAG_CONFIG.topK, minScore = RAG_CONFIG.minScore) {
  if (!pool) await initVectorDB();

  // Fix: Handle queryText being an object (wrapped with userId/filters)
  const textStr = (typeof queryText === 'object' && queryText !== null) ? queryText.toString() : queryText;

  console.log(`[RAG] Vector search for: "${textStr.substring(0, 50)}..." (Top ${topK})`);

  const client = await pool.connect();
  try {
    // 1. Generate Embedding for the query
    // Use textStr, not queryText object
    const queryEmbedding = await getEmbedding(textStr);

    if (!queryEmbedding || queryEmbedding.length === 0) {
      console.log('[RAG] 获取查询向量失败');
      return [];
    }

    const vectorStr = `[${queryEmbedding.join(',')}]`;
    const params = [vectorStr, minScore, topK, queryText];

    // 混合搜索权重配置 (可配置)
    const ALPHA = parseFloat(process.env.RAG_WEIGHT_VECTOR || '0.7');
    const BETA = parseFloat(process.env.RAG_WEIGHT_KEYWORD || '0.3');

    // 构建过滤条件 (Security Penetration Filter)
    let securityClause = 'AND d.is_published = 1';
    const securityParams = [];

    if (queryText.filter && queryText.filter.publicOnly) {
      securityClause += `
        AND d.is_private = 0
        AND (
          (e.metadata->>'category' = 'Website') OR 
          (e.metadata->>'category' = '官网') OR 
          (e.metadata->>'category' = '新闻中心') OR 
          (e.metadata->>'tags' ILIKE '%Public%') OR
          (e.metadata->>'tags' ILIKE '%公开%')
        )
      `;
    } else if (queryText.userId) {
      const uIdx = params.length + securityParams.length + 1; // Fix: Correct offset
      securityParams.push(queryText.userId);
      securityClause += `
        AND (
          d.is_private = 0 
          OR d.author_id = $${uIdx}
          OR (SELECT position FROM users WHERE id = $${uIdx}) IN ('部长', '副总经理', '总经理', '董事长')
          OR (
            d.source_module = 'tasks' AND (
              EXISTS (SELECT 1 FROM tasks t WHERE t.id = d.source_id AND (t.assignee_id = $${uIdx} OR t.creator_id = $${uIdx}))
              OR EXISTS (SELECT 1 FROM task_collaborations tc WHERE tc.task_id = d.source_id AND tc.collaborator_id = $${uIdx} AND tc.status = 'approved')
            )
          )
          OR (
            d.source_module = 'projects' AND (
                EXISTS (SELECT 1 FROM projects p WHERE p.id = d.source_id AND (p.manager_id = $${uIdx} OR p.created_by = $${uIdx}))
                OR EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = d.source_id AND pm.user_id = $${uIdx})
            )
          )
        )
      `;
    } else {
      // Default to public only if no user context
      securityClause += ' AND d.is_private = 0';
    }

    // [New Phase 2] Granular Filters
    if (queryText.filters) {
      const { category, date_range } = queryText.filters;

      // Category Filter
      if (category && category !== 'all') {
        const catIdx = params.length + securityParams.length + 1; // Fix: Correct offset
        securityParams.push(category);
        securityClause += ` AND (e.metadata->>'category' ILIKE $${catIdx} OR d.title ILIKE $${catIdx})`;
      }

      // Date Range Filter
      if (date_range) {
        let interval = null;
        if (date_range === 'last_week') interval = '7 days';
        if (date_range === 'last_month') interval = '1 month';
        if (date_range === 'last_year') interval = '1 year';

        if (interval) {
          securityClause += ` AND d.created_at >= NOW() - INTERVAL '${interval}'`;
        }
      }
    }

    /**
     * 混合搜索策略：
     * 1. 向量相似度 (1 - distance)
     * 2. Trigram 相似度 (similarity 函数)
     */
    const sql = `
      SELECT 
        e.document_id,
        e.chunk_index,
        e.chunk_text,
        e.metadata,
        (1 - (e.embedding <=> $1::vector)) as vector_score,
        similarity(e.chunk_text, $4) as keyword_score,
        (
          (${ALPHA} * (1 - (e.embedding <=> $1::vector))) + 
          (${BETA} * similarity(e.chunk_text, $4))
        ) as final_score
      FROM document_embeddings e
      JOIN documents d ON e.document_id = d.id
      WHERE 
        ((1 - (e.embedding <=> $1::vector)) > $2
        OR (similarity(e.chunk_text, $4) > 0.3))
        ${securityClause}
      ORDER BY final_score DESC
      LIMIT $3
    `;

    const finalParams = [...params, ...securityParams];
    const result = await client.query(sql, finalParams);

    console.log(`[RAG] 混合搜索完成: 找到 ${result.rows.length} 个结果`);

    return result.rows.map(row => ({
      doc_id: row.document_id,
      document_id: row.document_id,
      chunk_index: row.chunk_index,
      chunk_text: row.chunk_text,
      metadata: row.metadata,
      score: parseFloat(row.final_score),
      vector_score: parseFloat(row.vector_score),
      keyword_score: parseFloat(row.keyword_score)
    }));
  } catch (error) {
    console.error('[RAG] 混合搜索失败:', error.message);
    return [];
  } finally {
    client.release();
  }
}

/**
 * 获取相关上下文（用于RAG）
 */
async function getRelevantContext(query, maxResults = RAG_CONFIG.contextTopK) {
  const results = await vectorSearch(query, RAG_CONFIG.topK, RAG_CONFIG.minScore);

  if (results.length === 0) {
    return { context: '', sources: [] };
  }

  console.log(`[RAG] 原始检索命中 ${results.length} 个片段，开始图谱增强与上下文扩展...`);

  // 1. 识别重点命中的文档 (Top 3)
  const topHits = [];
  const seenDocs = new Set();
  for (const r of results) {
    if (!seenDocs.has(r.doc_id)) {
      seenDocs.add(r.doc_id);
      topHits.push(r);
    }
    if (topHits.length >= 3) break;
  }

  // 2. 知识图谱与实体增强 (Graph & Entity Discovery)
  // 寻找关联文档：通过显式链接(Links) 和 隐式核心实体(Entities)
  const linkedDocIds = new Map(); // id -> source_type

  for (const hit of topHits) {
    try {
      // 2.1 显式关联 (Explicit Links)
      const links = await pool.query(`
        SELECT target_doc_id, link_type 
        FROM document_links 
        WHERE source_doc_id = $1 
        AND link_type IN ('UPDATE', 'SUPPLEMENT', 'REFERENCE')
        UNION
        SELECT source_doc_id as target_doc_id, 'REVERSED' as link_type
        FROM document_links 
        WHERE target_doc_id = $1 AND link_type = 'UPDATE'
      `, [hit.doc_id]);
      links.rows.forEach(l => linkedDocIds.set(l.target_doc_id, `Link:${l.link_type}`));

      // 2.2 隐式实体关联 (Implicit Entity Links) [P3]
      // 找到命中文档的 Top 3 核心实体，然后寻找共用这些实体的其他文档
      const entities = await pool.query(`
        SELECT entity_name, entity_type
        FROM document_entities
        WHERE doc_id = $1
        LIMIT 3
      `, [hit.doc_id]);

      if (entities.rows.length > 0) {
        const entityNames = entities.rows.map(e => e.entity_name);
        const entityDocs = await pool.query(`
          SELECT doc_id, entity_name
          FROM document_entities
          WHERE entity_name = ANY($1)
          AND doc_id != $2
          LIMIT 5
        `, [entityNames, hit.doc_id]);

        entityDocs.rows.forEach(ed => {
          if (!linkedDocIds.has(ed.doc_id)) {
            linkedDocIds.set(ed.doc_id, `Entity:${ed.entity_name}`);
          }
        });
      }
    } catch (e) {
      console.warn(`[Graph-RAG] 获取关联失败: ${e.message}`);
    }
  }

  const finalChunks = [];
  const processedKeys = new Set();

  // 3. 核心块窗口扩展与关联块拉取
  const seenDocIds = new Set(topHits.map(h => h.doc_id));
  const docsToFetch = new Set([...seenDocIds, ...linkedDocIds.keys()]);

  for (const docId of docsToFetch) {
    const isPrimary = seenDocIds.has(docId);
    const relationType = linkedDocIds.get(docId) || 'Primary';

    try {
      let targetIndexes = [];
      if (isPrimary) {
        targetIndexes = results.filter(r => r.doc_id === docId).map(r => r.chunk_index);
      } else {
        targetIndexes = [0]; // 关联文档拉取概要/第一块
      }

      for (const idx of targetIndexes) {
        const res = await pool.query(`
          SELECT chunk_text, chunk_index, metadata
          FROM document_embeddings 
          WHERE document_id = $1 
          AND chunk_index BETWEEN $2 AND $3
          AND (metadata->>'type' = 'original' OR metadata->>'isOriginal' = 'true')
          ORDER BY chunk_index ASC
        `, [docId, idx - (isPrimary ? 1 : 0), idx + (isPrimary ? 1 : 0)]);

        for (const row of res.rows) {
          const key = `${docId}_${row.chunk_index}`;
          if (!processedKeys.has(key)) {
            finalChunks.push({
              content: row.chunk_text,
              title: row.metadata?.title || '未知片段',
              relation: relationType,
              isLinked: !isPrimary
            });
            processedKeys.add(key);
          }
        }
      }
    } catch (e) {
      console.error(`[RAG] 拉取内容失败: ${e.message}`);
    }
  }

  // 4. [Optimization 2] 注入文档摘要
  const summaries = results.filter(r => r.metadata?.type === 'summary');
  if (summaries.length > 0) {
    for (const s of summaries) {
      finalChunks.unshift({
        content: s.chunk_text,
        title: (s.metadata?.title || '未知') + ' (概要)',
        relation: 'Summary',
        isSummary: true
      });
    }
  }

  // 5. 构建上下文字符串
  const context = finalChunks
    .map(c => `【${c.relation !== 'Primary' ? `${c.relation}: ` : ''}${c.title}】\n${c.content}`)
    .join('\n\n---\n\n');

  const sources = topHits.map(r => ({
    doc_id: r.doc_id,
    title: r.metadata?.title || '未知文档',
    score: r.score
  }));

  return { context, sources };
}

/**
 * AI 重排序 (AI Reranker)
 * 使用轻量级模型对结果进行逻辑相关性评分并过滤
 */
async function rerankResults(query, chunks) {
  try {
    const prompt = `你是一个检索专家。请从以下知识片段中，选出与问题最相关的【最多5个】片段。
无需解释，直接按重要程度从高到低输出它们的编号（如 1, 3, 5）。

问题: "${query}"

知识片段:
${chunks.map((c, i) => `[${i + 1}] (来自: ${c.title})\n${c.content.substring(0, 100)}...`).join('\n')}

请只输出编号，用逗号分隔:`;

    const response = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: AI_MODEL,
        prompt: prompt,
        stream: false,
        options: { temperature: 0.1 }
      })
    });

    if (!response.ok) return chunks.slice(0, 5);

    const data = await response.json();
    const text = data.response?.trim() || '';
    const selectedIndexes = text.match(/\d+/g)?.map(n => parseInt(n) - 1)
      .filter(idx => idx >= 0 && idx < chunks.length) || [];

    if (selectedIndexes.length === 0) return chunks.slice(0, 5);

    return selectedIndexes.slice(0, 5).map(idx => chunks[idx]);
  } catch (e) {
    console.warn(`[Reranker] AI 重排序失败: ${e.message}`);
    return chunks.slice(0, 5);
  }
}

/**
 * 索引所有文档
 * P0优化：优先使用original_content字段
 */
async function indexAllDocuments() {
  if (!pool) return { success: false, error: 'pgvector未初始化' };

  try {
    // 从数据库获取所有文档，包含原始内容
    const result = await pool.query(`
      SELECT d.id, d.title, d.content, d.original_content, d.tags, c.name as category_name
      FROM documents d
      LEFT JOIN categories c ON d.category_id = c.id
      WHERE d.content IS NOT NULL AND d.content != ''
    `);

    let indexed = 0;
    for (const doc of result.rows) {
      // P0: 优先使用原始内容
      const res = await indexDocument(
        doc.id,
        doc.title,
        doc.content,
        doc.category_name || '',
        doc.tags || '',
        doc.original_content  // P0: 传入原始内容
      );
      if (res.success) indexed++;
    }

    console.log(`✅ 共索引 ${indexed}/${result.rows.length} 个文档 (P0原文索引启用)`);
    return { success: true, indexed, total: result.rows.length };
  } catch (error) {
    console.error('批量索引失败:', error.message);
    return { success: false, error: error.message };
  }
}

// 关键词搜索 (简单的 ILIKE 实现，针对精确匹配)
async function keywordSearch(queryText, topK = 10) {
  if (!pool) await initVectorDB();

  // 简单的关键词匹配搜索分块
  // 按照匹配长度排序（越短的块包含关键词，密度越高？）或者简单按chunk_index
  // 这里我们简单取前 topK
  const sql = `
    SELECT 
      document_id as doc_id,
      chunk_text,
      metadata,
      0 as score
    FROM document_embeddings
    WHERE chunk_text ILIKE $1
    LIMIT $2
  `;

  try {
    const res = await pool.query(sql, [`%${queryText}%`, topK]);
    return res.rows.map(row => ({
      ...row,
      metadata: typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata
    }));
  } catch (error) {
    console.error('Keyword search error:', error);
    return [];
  }
}

// 混合检索 (Hybrid Search) - 使用 Reciprocal Rank Fusion (RRF)
async function hybridSearch(queryText, topK = 10) {
  try {
    // 1. 并行执行向量搜索和关键词搜索
    // 关键词搜索获取更多候选以增加召回
    const [vectorResults, keywordResults] = await Promise.all([
      vectorSearch(queryText, topK * 2),
      keywordSearch(queryText, topK * 2)
    ]);

    // 2. RRF 融合
    // RRF score = 1 / (k + rank)
    const k = 60; // RRF 常数
    const fusedScores = new Map(); // id -> { doc, score }

    // 处理向量结果
    vectorResults.forEach((item, index) => {
      // 使用 chunk_text 作为唯一键太长，使用 document_id + chunk_index 如果有?
      // 现在的 item 没有 chunk_index, 只有 chunk_text. 
      // 假设 chunk_text 是唯一的，或者我们只关心内容。
      // 为了精确去重，最好在 sql 中查出 id 或 chunk_id. 
      // 现在的 vectorSearch select 了 id lines? No.
      // vectorSearch SQL: SELECT id, document_id, chunk_text... (Let's check vectorSearch implementation)
      // 假设 vectorSearch 返回了唯一标识。如果没有，我们用 chunk_text 的哈希或直接用 chunk_text 
      const key = item.chunk_text;
      if (!fusedScores.has(key)) {
        fusedScores.set(key, { ...item, rrf_score: 0 });
      }
      fusedScores.get(key).rrf_score += 1 / (k + index + 1);
    });

    // 处理关键词结果
    keywordResults.forEach((item, index) => {
      const key = item.chunk_text;
      if (!fusedScores.has(key)) {
        fusedScores.set(key, {
          doc_id: item.doc_id,
          chunk_text: item.chunk_text,
          metadata: item.metadata,
          score: 0, // keyword match basic score
          rrf_score: 0
        });
      }
      fusedScores.get(key).rrf_score += 1 / (k + index + 1);
    });

    // 3. 排序并取 TopK
    const sortedResults = Array.from(fusedScores.values())
      .sort((a, b) => b.rrf_score - a.rrf_score)
      .slice(0, topK);

    return sortedResults;

  } catch (error) {
    console.error('Hybrid search error:', error);
    // 降级回向量搜索
    return vectorSearch(queryText, topK);
  }
}

module.exports = {
  initVectorDB,
  getEmbedding,
  indexDocument,
  indexAllDocuments,
  vectorSearch,
  keywordSearch,
  hybridSearch,
  getRelevantContext,
  chunkText,
  enhanceDocument
};
