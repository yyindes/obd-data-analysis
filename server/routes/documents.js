const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../db');
const { authenticateToken, optionalAuth, isAdmin, isSuperAdmin } = require('../middleware/auth');
const { extractTitle } = require('../services/documentParser');
const { removeFromIndex, indexSingleDocument } = require('../services/rag');
const { canManageResource, checkPermission } = require('../services/permissionService');

const router = express.Router();

// Chinese number to Arabic number mapping
const chineseToArabic = {
  '零': '0', '一': '1', '二': '2', '三': '3', '四': '4',
  '五': '5', '六': '6', '七': '7', '八': '8', '九': '9', '十': '10',
  '十一': '11', '十二': '12', '十三': '13', '十四': '14', '十五': '15',
  '十六': '16', '十七': '17', '十八': '18', '十九': '19', '二十': '20',
  '二十一': '21', '二十二': '22', '二十三': '23', '二十四': '24', '二十五': '25',
  '二十六': '26', '二十七': '27', '二十八': '28', '二十九': '29', '三十': '30'
};

// 生成搜索变体（中文数字 <-> 阿拉伯数字）
const generateSearchVariants = (search) => {
  let variants = [search];

  // 中文数字转阿拉伯数字
  let converted = search;
  for (const [cn, num] of Object.entries(chineseToArabic)) {
    converted = converted.replace(new RegExp(cn, 'g'), num);
  }
  if (converted !== search) variants.push(converted);

  // 阿拉伯数字转中文数字（常用的1-30）
  const arabicToChinese = Object.fromEntries(Object.entries(chineseToArabic).map(([k, v]) => [v, k]));
  let converted2 = search;
  // 先匹配较长的数字
  for (let i = 30; i >= 1; i--) {
    if (arabicToChinese[String(i)]) {
      converted2 = converted2.replace(new RegExp(String(i), 'g'), arabicToChinese[String(i)]);
    }
  }
  if (converted2 !== search && !variants.includes(converted2)) variants.push(converted2);

  return variants;
};

// 获取文档列表（支持分页、筛选、搜索）
router.get('/', optionalAuth, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      category,
      search,
      tag,
      author,
      sort = 'created_at',
      order = 'desc'
    } = req.query;

    const offset = (parseInt(page) - 1) * parseInt(limit);
    let whereClause = 'WHERE d.is_published = 1';
    const params = [];

    // 分类筛选（包含子分类的文档）
    if (category) {
      // 获取该分类及其所有子分类的ID
      const childCategories = await query('SELECT id FROM categories WHERE parent_id = $1', [category]);
      const categoryIds = [category, ...childCategories.map(c => c.id)];
      const placeholders = categoryIds.map((_, i) => `$${params.length + i + 1}`).join(',');
      whereClause += ` AND d.category_id IN (${placeholders})`;
      params.push(...categoryIds);
    }

    // 搜索（标题、内容、摘要）- 支持中文数字和阿拉伯数字互转
    if (search) {
      const variants = generateSearchVariants(search);
      const conditions = variants.map((_, i) => {
        const base = params.length + i * 4;
        return `(d.title LIKE $${base + 1} OR d.content LIKE $${base + 2} OR d.summary LIKE $${base + 3} OR d.tags LIKE $${base + 4})`;
      }).join(' OR ');
      whereClause += ` AND (${conditions})`;
      for (const v of variants) {
        const searchTerm = `%${v}%`;
        params.push(searchTerm, searchTerm, searchTerm, searchTerm);
      }
    }

    // 标签筛选
    if (tag) {
      whereClause += ` AND d.tags LIKE $${params.length + 1}`;
      params.push(`%${tag}%`);
    }

    // 作者筛选
    if (author) {
      whereClause += ` AND d.author_id = $${params.length + 1}`;
      params.push(author);
    }

    // 验证排序字段
    const validSortFields = ['created_at', 'updated_at', 'view_count', 'title'];
    const sortField = validSortFields.includes(sort) ? sort : 'created_at';
    const sortOrder = order.toLowerCase() === 'asc' ? 'ASC' : 'DESC';

    // 获取总数
    const countSql = `SELECT COUNT(*) as total FROM documents d ${whereClause}`;
    const countResult = await queryOne(countSql, params);
    const total = countResult?.total || 0;

    // 获取文档列表
    // 标题排序：提取 "总第XXX期" 或 "第XXX期" 中的数字进行排序
    let orderClause;
    if (sortField === 'title') {
      // PostgreSQL兼容的标题排序 - 提取期数进行数字排序
      orderClause = `
        CAST(
          COALESCE(
            NULLIF(
              REGEXP_REPLACE(d.title, '.*[总第]([0-9]+)期.*', '\\1'),
              d.title
            ),
            '0'
          ) AS INTEGER
        ) ${sortOrder}`;
    } else {
      orderClause = `d.${sortField} ${sortOrder}`;
    }

    const baseSql = `
      SELECT
        d.id, d.title, d.summary, d.category_id, d.author_id, d.tags,
        d.view_count, d.is_published, d.created_at, d.updated_at, d.file_type,
        LENGTH(d.content) as content_length,
        d.file_size, d.parse_quality, d.parse_version,
        c.name as category_name, c.icon as category_icon, c.color as category_color,
        COALESCE(u.real_name, u.username) as author_name,
        dept.name as department_name
      FROM documents d
      LEFT JOIN categories c ON d.category_id = c.id
      LEFT JOIN users u ON d.author_id = u.id
      LEFT JOIN departments dept ON u.department_id = dept.id
    `;

    // --- Private Document Security Filter ---
    const userId = req.user ? req.user.id : null;
    const isAdminUser = isAdmin(req.user);

    if (!isAdminUser) {
      if (!userId) {
        // Public only for unauthenticated users
        whereClause += ' AND (d.is_private = 0)';
      } else {
        // Management/Collaborator Penetration Logic
        const securityIdx = params.length + 1;
        params.push(userId);
        whereClause += ` AND (
          d.is_private = 0 
          OR d.author_id = $${securityIdx}
          OR (SELECT position FROM users WHERE id = $${securityIdx}) IN ('部长', '副总经理', '总经理', '董事长')
          OR (
            d.source_module = 'tasks' AND (
              EXISTS (SELECT 1 FROM tasks t WHERE t.id = d.source_id AND (t.assignee_id = $${securityIdx} OR t.creator_id = $${securityIdx}))
              OR EXISTS (SELECT 1 FROM task_collaborations tc WHERE tc.task_id = d.source_id AND tc.collaborator_id = $${securityIdx} AND tc.status = 'approved')
            )
          )
          OR (
            d.source_module = 'projects' AND (
                EXISTS (SELECT 1 FROM projects p WHERE p.id = d.source_id AND (p.manager_id = $${securityIdx} OR p.created_by = $${securityIdx}))
                OR EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = d.source_id AND pm.user_id = $${securityIdx})
            )
          )
        )`;
      }
    }
    // ----------------------------------------

    const sql = `
      ${baseSql}
      ${whereClause}
      ORDER BY ${orderClause}
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const documents = await query(sql, [...params, parseInt(limit), offset]);

    // 处理标签
    const docsWithTags = documents.map(doc => ({
      ...doc,
      tags: doc.tags ? doc.tags.split(',').map(t => t.trim()) : []
    }));

    res.json({
      documents: docsWithTags,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Get documents error:', error);
    res.status(500).json({ error: 'Failed to get document list' });
  }
});

// ============ 批量操作路由（必须在 /:id 之前）===========

// 清空分类下所有文档（仅 superadmin 和 admin 可操作）
router.post('/clear-category/:categoryId', authenticateToken, async (req, res) => {
  try {
    const { categoryId } = req.params;

    // 权限检查：仅管理员可清空分类
    if (!isAdmin(req.user)) {
      return res.status(403).json({ error: '需要管理员权限' });
    }

    const fs = require('fs');
    const path = require('path');

    // 获取该分类下所有文档
    const docs = await query('SELECT id, file_path FROM documents WHERE category_id = $1', [categoryId]);

    if (docs.length === 0) {
      return res.json({ message: 'No documents in this category', deletedCount: 0 });
    }

    let deletedCount = 0;
    for (const doc of docs) {
      // 删除收藏
      await run('DELETE FROM favorites WHERE document_id = $1', [doc.id]);
      // Delete document
      await run('DELETE FROM documents WHERE id = $1', [doc.id]);

      // 删除关联文件
      if (doc.file_path) {
        const filePath = path.join(__dirname, '../uploads', doc.file_path);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      }
      deletedCount++;
    }

    res.json({ message: `Cleared ${deletedCount} documents`, deletedCount });
  } catch (error) {
    console.error('Clear category error:', error);
    res.status(500).json({ error: 'Failed to clear category' });
  }
});

// 批量删除文档
router.post('/batch-delete', authenticateToken, async (req, res) => {
  try {
    const { ids } = req.body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'Please select documents to delete' });
    }

    // 只有管理员可以批量删除
    if (!isAdmin(req.user)) {
      return res.status(403).json({ error: 'Only admin can batch delete' });
    }

    const fs = require('fs');
    const path = require('path');
    let deletedCount = 0;

    for (const docId of ids) {
      const doc = await queryOne('SELECT file_path FROM documents WHERE id = $1', [docId]);
      if (doc) {
        // 删除收藏
        await run('DELETE FROM favorites WHERE document_id = $1', [docId]);
        // Delete document
        await run('DELETE FROM documents WHERE id = $1', [docId]);

        // 同步删除向量索引
        removeFromIndex(docId).catch(e => console.error('Failed to delete index:', e));

        // 删除关联文件
        if (doc.file_path) {
          const filePath = path.join(__dirname, '../uploads', doc.file_path);
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
        }
        deletedCount++;
      }
    }

    res.json({ message: `Deleted ${deletedCount} documents`, deletedCount });
  } catch (error) {
    console.error('Batch delete error:', error);
    res.status(500).json({ error: 'Batch delete failed' });
  }
});

// 批量刷新文档标题（从解析内容中智能提取）
router.post('/refresh-titles', authenticateToken, async (req, res) => {
  try {
    // 只有管理员可以执行
    if (!isAdmin(req.user)) {
      return res.status(403).json({ error: '需要管理员权限' });
    }

    // 获取所有有内容的文档
    const docs = await query("SELECT id, title, content, file_name FROM documents WHERE content IS NOT NULL AND content != ''");

    let updatedCount = 0;
    let skippedCount = 0;
    const results = [];

    for (const doc of docs) {
      const fileTitle = doc.file_name
        ? doc.file_name.replace(/\.[^/.]+$/, '')
        : doc.title;

      const newTitle = extractTitle(doc.content, fileTitle);

      // 只有当新标题与旧标题不同时才更新
      if (newTitle !== doc.title) {
        await run('UPDATE documents SET title = $1, updated_at = NOW() WHERE id = $2', [newTitle, doc.id]);
        results.push({
          id: doc.id,
          oldTitle: doc.title,
          newTitle: newTitle
        });
        updatedCount++;
      } else {
        skippedCount++;
      }
    }

    console.log(`Title refresh complete: updated ${updatedCount}, skipped ${skippedCount}`);
    res.json({
      message: `Updated ${updatedCount} document titles, skipped ${skippedCount}`,
      updatedCount,
      skippedCount,
      results
    });
  } catch (error) {
    console.error('Refresh titles error:', error);
    res.status(500).json({ error: 'Failed to refresh titles' });
  }
});

// [优化] 批量重解析 - 使用队列异步处理
router.post('/batch-reparse', authenticateToken, async (req, res) => {
  try {
    // Only admin can execute
    if (!isAdmin(req.user)) {
      return res.status(403).json({ error: '需要管理员权限' });
    }

    const { docIds, filter, force } = req.body;
    let targetDocIds = [];

    if (docIds && Array.isArray(docIds)) {
      // 指定文档ID列表
      targetDocIds = docIds;
    } else if (filter) {
      // 按条件筛选
      let sql = 'SELECT id FROM documents WHERE file_path IS NOT NULL';
      const params = [];
      let paramIndex = 1;

      if (filter.categoryId) {
        sql += ` AND category_id = $${paramIndex++}`;
        params.push(filter.categoryId);
      }
      if (filter.minQuality !== undefined) {
        sql += ` AND (parse_quality IS NULL OR parse_quality < $${paramIndex++})`;
        params.push(filter.minQuality);
      }
      if (filter.parseVersion !== undefined) {
        sql += ` AND (parse_version IS NULL OR parse_version < $${paramIndex++})`;
        params.push(filter.parseVersion);
      }

      sql += ' ORDER BY created_at DESC';
      if (filter.limit) {
        sql += ` LIMIT $${paramIndex++}`;
        params.push(filter.limit);
      }

      const docs = await query(sql, params);
      targetDocIds = docs.map(d => d.id);
    } else {
      return res.status(400).json({ error: '请提供 docIds 或 filter 参数' });
    }

    if (targetDocIds.length === 0) {
      return res.json({ success: true, message: '没有符合条件的文档', queued: 0 });
    }

    // 添加到队列
    const { addBatchToQueue, getQueueStatus } = require('../services/reparseQueue');
    await addBatchToQueue(targetDocIds, { force: force || false });

    const status = await getQueueStatus();

    res.json({
      success: true,
      message: `已添加 ${targetDocIds.length} 个文档到重解析队列`,
      queued: targetDocIds.length,
      queueStatus: status
    });
  } catch (error) {
    console.error('Batch reparse error:', error);
    res.status(500).json({ error: '批量重解析失败: ' + error.message });
  }
});

// 获取队列状态
router.get('/reparse-queue/status', authenticateToken, async (req, res) => {
  try {
    if (!isAdmin(req.user)) {
      return res.status(403).json({ error: '需要管理员权限' });
    }

    const { getQueueStatus } = require('../services/reparseQueue');
    const status = await getQueueStatus();
    res.json(status);
  } catch (error) {
    console.error('Queue status error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Reparse single document
router.post('/:id/reparse', authenticateToken, async (req, res) => {
  try {
    const docId = req.params.id;

    // Only admin can execute
    if (!isAdmin(req.user)) {
      return res.status(403).json({ error: '需要管理员权限' });
    }

    // Get document info
    const doc = await queryOne('SELECT id, title, file_path, file_name, file_size, file_hash, parse_version, parse_quality FROM documents WHERE id = $1', [docId]);
    if (!doc) {
      return res.status(404).json({ error: 'Document not found' });
    }

    if (!doc.file_path) {
      return res.status(400).json({ error: 'Document has no associated file, cannot reparse' });
    }

    const fs = require('fs');
    const path = require('path');
    const { parseDocument, evaluateParseQuality } = require('../services/documentParser');
    const { indexSingleDocument } = require('../services/rag');

    const filePath = path.join(__dirname, '../uploads', doc.file_path);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Source file is missing, cannot reparse' });
    }

    console.log(`Reparsing document ID: ${docId}, Title: ${doc.title}`);
    console.log(`File path: ${filePath}`);

    // [优化] 计算文件哈希，检查是否需要重新解析
    const crypto = require('crypto');
    const fileBuffer = fs.readFileSync(filePath);
    const currentHash = crypto.createHash('md5').update(fileBuffer).digest('hex');
    const CURRENT_PARSE_VERSION = 6; // 解析器版本号: v6=Vision API Key修复

    // 检查是否可以跳过解析 (相同哈希 + 相同版本)
    if (doc.file_hash === currentHash && doc.parse_version === CURRENT_PARSE_VERSION && !req.query.force) {
      console.log(`[Cache] 文件未变更且解析版本相同，跳过重解析`);
      const currentContentLen = (await queryOne('SELECT LENGTH(content) as len FROM documents WHERE id = $1', [docId]))?.len || 0;
      return res.json({
        success: true,
        message: '文件未变更，无需重新解析',
        cached: true,
        oldContentLength: currentContentLen,
        newContentLength: currentContentLen,
        qualityScore: doc.parse_quality || 0,
        title: doc.title
      });
    }

    // Reparse document
    let result;
    try {
      result = await parseDocument(filePath, doc.file_name);
    } catch (parseErr) {
      console.error('CRITICAL: parseDocument crashed:', parseErr);
      return res.status(500).json({ error: `解析引擎崩溃: ${parseErr.message}` });
    }

    if (!result.success) {
      console.error(`Parse failed for ${doc.title}:`, result.error);
      return res.status(500).json({ error: `解析失败: ${result.error}` });
    }

    console.log(`Parse success. Content length: ${result.content.length}`);

    const oldContentLen = (await queryOne('SELECT LENGTH(content) as len FROM documents WHERE id = $1', [docId]))?.len || 0;
    const newContentLen = result.content.length;

    // Quality evaluation
    const fileExt = doc.file_name ? require('path').extname(doc.file_name).toLowerCase() : '.pdf';
    console.log(`Evaluating quality for ${fileExt}...`);

    let quality;
    try {
      quality = evaluateParseQuality(result.content, doc.file_size || 0, {
        pages: result.pages || 1,
        isImagePDF: result.isImagePDF || false,
        fileType: fileExt
      });
    } catch (evalErr) {
      console.error('CRITICAL: evaluateParseQuality crashed:', evalErr);
      return res.status(500).json({ error: `评分系统崩溃: ${evalErr.message}` });
    }

    console.log(`Quality score: ${quality.score}, Level: ${quality.level}`);

    // Update document content - P0: 保存原始内容和处理信息
    const fileTitle = doc.file_name ? doc.file_name.replace(/\.[^/.]+$/, '') : doc.title;
    let newTitle;
    try {
      newTitle = extractTitle(result.content, fileTitle);
    } catch (titleErr) {
      console.error('CRITICAL: extractTitle crashed:', titleErr);
      newTitle = fileTitle;
    }

    const originalContent = result.originalContent || result.content;
    const processingInfo = JSON.stringify(result.processingInfo || {});

    console.log('Cleaning up old insights/embeddings...');
    await run('DELETE FROM document_insights WHERE doc_id = $1', [docId]);
    await run('DELETE FROM document_entities WHERE doc_id = $1', [docId]);

    console.log('Updating database...');
    await run(`
      UPDATE documents 
      SET content = $1, original_content = $2, title = $3, parse_quality = $4, processing_info = $5, 
          file_hash = $6, parse_version = $7, parse_cached_at = NOW(), updated_at = NOW()
      WHERE id = $8
    `, [result.content, originalContent, newTitle, quality.score, processingInfo, currentHash, CURRENT_PARSE_VERSION, docId]);

    // Reindex
    console.log('Triggering re-index...');
    indexSingleDocument(docId).catch(e => console.log(`Index failed: ${e.message}`));

    console.log(`Reparse complete: ${newTitle} (content ${oldContentLen} -> ${newContentLen} chars) [quality: ${quality.score}]`);

    res.json({
      success: true,
      message: '解析完成',
      oldContentLength: oldContentLen,
      newContentLength: newContentLen,
      qualityScore: quality.score,
      qualityLevel: quality.level,
      title: newTitle
    });
  } catch (error) {
    console.error('Reparse error:', error);
    res.status(500).json({ error: 'Reparse failed: ' + error.message });
  }
});

// ============ Single document operations ============

// Get single document
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const doc = await queryOne(`
      SELECT 
        d.*,
        c.name as category_name, c.icon as category_icon, c.color as category_color,
        u.username as author_name
      FROM documents d
      LEFT JOIN categories c ON d.category_id = c.id
      LEFT JOIN users u ON d.author_id = u.id
      WHERE d.id = $1
    `, [req.params.id]);

    if (!doc) {
      return res.status(404).json({ error: 'Document not found' });
    }

    // If document is unpublished, only author and admin can view
    if (!doc.is_published) {
      if (!req.user || (req.user.id !== doc.author_id && !isAdmin(req.user))) {
        return res.status(404).json({ error: 'Document not found' });
      }
    }

    // --- Private Document Security Check (Detail View) ---
    if (doc.is_private && !isAdmin(req.user)) {
      const userId = req.user ? req.user.id : null;
      if (!userId) {
        return res.status(403).json({ error: 'Private document: Login required' });
      }

      const dbUser = await queryOne('SELECT position FROM users WHERE id = $1', [userId]);
      const isExecutive = ['部长', '副总经理', '总经理', '董事长'].includes(dbUser?.position);

      let hasAccess = (doc.author_id === userId) || isExecutive;

      if (!hasAccess && doc.source_module === 'tasks' && doc.source_id) {
        const task = await queryOne('SELECT assignee_id, creator_id FROM tasks WHERE id = $1', [doc.source_id]);
        if (task?.assignee_id === userId || task?.creator_id === userId) hasAccess = true;

        if (!hasAccess) {
          const collab = await queryOne(
            'SELECT 1 FROM task_collaborations WHERE task_id = $1 AND collaborator_id = $2 AND status = $3',
            [doc.source_id, userId, 'approved']
          );
          if (collab) hasAccess = true;
        }
      }

      if (!hasAccess && doc.source_module === 'projects' && doc.source_id) {
        const project = await queryOne('SELECT manager_id, created_by FROM projects WHERE id = $1', [doc.source_id]);
        if (project?.manager_id === userId || project?.created_by === userId) hasAccess = true;

        if (!hasAccess) {
          const member = await queryOne('SELECT 1 FROM project_members WHERE project_id = $1 AND user_id = $2', [doc.source_id, userId]);
          if (member) hasAccess = true;
        }
      }

      if (!hasAccess) {
        return res.status(403).json({ error: '您没有权限查看此私有成果文档' });
      }
    }
    // ----------------------------------------------------

    // Increase view count
    await run('UPDATE documents SET view_count = view_count + 1 WHERE id = $1', [req.params.id]);
    doc.view_count += 1;

    // Process tags
    doc.tags = doc.tags ? doc.tags.split(',').map(t => t.trim()) : [];

    // Check if favorited
    if (req.user) {
      const favorite = await queryOne(
        'SELECT id FROM favorites WHERE user_id = $1 AND document_id = $2',
        [req.user.id, doc.id]
      );
      doc.is_favorited = !!favorite;
    }

    res.json(doc);
  } catch (error) {
    console.error('Get document error:', error);
    res.status(500).json({ error: 'Failed to get document' });
  }
});

// Get related documents
router.get('/:id/related', async (req, res) => {
  try {
    const docId = req.params.id;
    const limit = parseInt(req.query.limit) || 5;

    // Get current document info
    const currentDoc = await queryOne('SELECT category_id, tags FROM documents WHERE id = $1', [docId]);
    if (!currentDoc) {
      return res.status(404).json({ error: 'Document not found' });
    }

    // Build query conditions
    let whereClauses = ['d.id != $1', 'd.is_published = 1'];
    let params = [docId];
    let orderBy = 'view_count DESC';

    // Same category priority
    if (currentDoc.category_id) {
      whereClauses.push('(d.category_id = $2 OR d.tags LIKE $3)');
      params.push(currentDoc.category_id);
      params.push(currentDoc.tags ? `%${currentDoc.tags.split(',')[0]}%` : '');
      orderBy = `CASE WHEN d.category_id = '${currentDoc.category_id}' THEN 0 ELSE 1 END, view_count DESC`;
    } else if (currentDoc.tags) {
      // Tag matching
      const firstTag = currentDoc.tags.split(',')[0]?.trim();
      if (firstTag) {
        whereClauses.push(`d.tags LIKE $${params.length + 1}`);
        params.push(`%${firstTag}%`);
      }
    }

    const relatedDocs = await query(`
      SELECT 
        d.id, d.title, d.summary, d.view_count, d.created_at,
        c.name as category_name, c.icon as category_icon, c.color as category_color
      FROM documents d
      LEFT JOIN categories c ON d.category_id = c.id
      WHERE ${whereClauses.join(' AND ')}
      ORDER BY ${orderBy}
      LIMIT $${params.length + 1}
    `, [...params, limit]);

    res.json(relatedDocs);
  } catch (error) {
    console.error('Get related documents error:', error);
    res.status(500).json({ error: 'Failed to get related documents' });
  }
});

// Create document
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { title, content, summary, category_id, tags, is_published = true } = req.body;

    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required' });
    }

    const docId = uuidv4();
    const tagsStr = Array.isArray(tags) ? tags.join(',') : (tags || '');

    await run(`
      INSERT INTO documents (id, title, content, summary, category_id, author_id, tags, is_published)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    `, [docId, title, content, summary || '', category_id || null, req.user.id, tagsStr, is_published ? 1 : 0]);

    // P0: 自动索引文档 (RAG)
    if (is_published) {
      // 异步索引，不阻塞响应
      indexSingleDocument(docId).catch(err => console.error('Auto-index failed:', err));
    }

    const doc = await queryOne(`
      SELECT 
        d.*,
        c.name as category_name, c.icon as category_icon,
        u.username as author_name
      FROM documents d
      LEFT JOIN categories c ON d.category_id = c.id
      LEFT JOIN users u ON d.author_id = u.id
      WHERE d.id = $1
    `, [docId]);

    doc.tags = doc.tags ? doc.tags.split(',').map(t => t.trim()) : [];

    res.status(201).json(doc);
  } catch (error) {
    console.error('Create document error:', error);
    res.status(500).json({ error: 'Failed to create document' });
  }
});

// Update document
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const docId = req.params.id;
    const { title, content, summary, category_id, tags, is_published } = req.body;

    // 检查文档是否存在以及权限
    const existingDoc = await queryOne('SELECT author_id FROM documents WHERE id = $1', [docId]);
    if (!existingDoc) {
      return res.status(404).json({ error: 'Document not found' });
    }

    // 只有作者或管理员(或部门经理)可以编辑
    const author = await queryOne('SELECT department_id FROM users WHERE id = $1', [existingDoc.author_id]);
    const canManage = await canManageResource(req.user.id, author?.department_id, existingDoc.author_id);

    if (!canManage) {
      // Fallback to explicit permission check for overriding
      const hasOverride = await checkPermission(req.user.id, 'doc:edit_any');
      if (!hasOverride) {
        return res.status(403).json({ error: 'No permission to edit this document' });
      }
    }

    const updates = [];
    const params = [];

    if (title) { updates.push(`title = $${params.length + 1}`); params.push(title); }
    if (content) { updates.push(`content = $${params.length + 1}`); params.push(content); }
    if (summary !== undefined) { updates.push(`summary = $${params.length + 1}`); params.push(summary); }
    if (category_id !== undefined) { updates.push(`category_id = $${params.length + 1}`); params.push(category_id || null); }
    if (tags !== undefined) {
      const tagsStr = Array.isArray(tags) ? tags.join(',') : tags;
      updates.push(`tags = $${params.length + 1}`);
      params.push(tagsStr);
    }
    if (is_published !== undefined) { updates.push(`is_published = $${params.length + 1}`); params.push(is_published ? 1 : 0); }

    if (updates.length > 0) {
      updates.push('updated_at = CURRENT_TIMESTAMP');
      params.push(docId);
      await run(`UPDATE documents SET ${updates.join(', ')} WHERE id = $${params.length}`, params);

      // P0: 更新索引
      if (is_published !== false) { // 只要不是明确取消发布
        indexSingleDocument(docId).catch(err => console.error('Update-index failed:', err));
      }
    }

    const doc = await queryOne(`
      SELECT 
        d.*,
        c.name as category_name, c.icon as category_icon,
        u.username as author_name
      FROM documents d
      LEFT JOIN categories c ON d.category_id = c.id
      LEFT JOIN users u ON d.author_id = u.id
      WHERE d.id = $1
    `, [docId]);

    doc.tags = doc.tags ? doc.tags.split(',').map(t => t.trim()) : [];

    res.json(doc);
  } catch (error) {
    console.error('Update document error:', error);
    res.status(500).json({ error: 'Failed to update document' });
  }
});

// Delete document
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const docId = req.params.id;

    const doc = await queryOne('SELECT author_id, file_path FROM documents WHERE id = $1', [docId]);
    if (!doc) {
      return res.status(404).json({ error: 'Document not found' });
    }

    // 只有作者或管理员(或部门经理)可以删除
    const author = await queryOne('SELECT department_id FROM users WHERE id = $1', [doc.author_id]);
    const canManage = await canManageResource(req.user.id, author?.department_id, doc.author_id);

    if (!canManage) {
      const hasOverride = await checkPermission(req.user.id, 'doc:delete_any');
      if (!hasOverride) {
        return res.status(403).json({ error: 'No permission to delete this document' });
      }
    }

    // 删除相关收藏
    await run('DELETE FROM favorites WHERE document_id = $1', [docId]);
    // Delete document
    await run('DELETE FROM documents WHERE id = $1', [docId]);

    // 同步删除向量索引
    removeFromIndex(docId).catch(e => console.error('Failed to delete index:', e));

    // 删除关联文件
    if (doc.file_path) {
      const fs = require('fs');
      const path = require('path');
      const filePath = path.join(__dirname, '../uploads', doc.file_path);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    res.json({ message: 'Document deleted' });
  } catch (error) {
    console.error('Delete document error:', error);
    res.status(500).json({ error: 'Failed to delete document' });
  }
});

// 收藏/取消收藏文档
router.post('/:id/favorite', authenticateToken, async (req, res) => {
  try {
    const docId = req.params.id;
    const userId = req.user.id;

    // 检查文档是否存在
    const doc = await queryOne('SELECT id FROM documents WHERE id = $1 AND is_published = 1', [docId]);
    if (!doc) {
      return res.status(404).json({ error: 'Document not found' });
    }

    // 检查是否已收藏
    const existing = await queryOne(
      'SELECT id FROM favorites WHERE user_id = $1 AND document_id = $2',
      [userId, docId]
    );

    if (existing) {
      // 取消收藏
      await run('DELETE FROM favorites WHERE id = $1', [existing.id]);
      res.json({ is_favorited: false, message: 'Unfavorited' });
    } else {
      // 添加收藏
      const favId = uuidv4();
      await run('INSERT INTO favorites (id, user_id, document_id) VALUES ($1, $2, $3)', [favId, userId, docId]);
      res.json({ is_favorited: true, message: 'Favorited' });
    }
  } catch (error) {
    console.error('Toggle favorite error:', error);
    res.status(500).json({ error: 'Operation failed' });
  }
});

// 获取用户收藏的文档
router.get('/user/favorites', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const countResult = await queryOne(
      'SELECT COUNT(*) as total FROM favorites WHERE user_id = $1',
      [req.user.id]
    );
    const total = countResult?.total || 0;

    const favorites = await query(`
      SELECT 
        d.id, d.title, d.summary, d.category_id, d.tags, d.view_count, d.created_at,
        c.name as category_name, c.icon as category_icon,
        u.username as author_name,
        f.created_at as favorited_at
      FROM favorites f
      JOIN documents d ON f.document_id = d.id
      LEFT JOIN categories c ON d.category_id = c.id
      LEFT JOIN users u ON d.author_id = u.id
      WHERE f.user_id = $1 AND d.is_published = 1
      ORDER BY f.created_at DESC
      LIMIT $2 OFFSET $3
    `, [req.user.id, parseInt(limit), offset]);

    const docsWithTags = favorites.map(doc => ({
      ...doc,
      tags: doc.tags ? doc.tags.split(',').map(t => t.trim()) : [],
      is_favorited: true
    }));

    res.json({
      documents: docsWithTags,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Get favorites error:', error);
    res.status(500).json({ error: 'Failed to get favorites' });
  }
});

// 获取用户的文档
router.get('/user/my-docs', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const countResult = await queryOne(
      'SELECT COUNT(*) as total FROM documents WHERE author_id = $1',
      [req.user.id]
    );
    const total = countResult?.total || 0;

    const documents = await query(`
      SELECT 
        d.*,
        c.name as category_name, c.icon as category_icon,
        u.username as author_name
      FROM documents d
      LEFT JOIN categories c ON d.category_id = c.id
      LEFT JOIN users u ON d.author_id = u.id
      WHERE d.author_id = $1
      ORDER BY d.updated_at DESC
      LIMIT $2 OFFSET $3
    `, [req.user.id, parseInt(limit), offset]);

    const docsWithTags = documents.map(doc => ({
      ...doc,
      tags: doc.tags ? doc.tags.split(',').map(t => t.trim()) : []
    }));

    res.json({
      documents: docsWithTags,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Get my docs error:', error);
    res.status(500).json({ error: 'Failed to get my documents' });
  }
});

// 获取热门标签
router.get('/meta/tags', async (req, res) => {
  try {
    const docs = await query('SELECT tags FROM documents WHERE is_published = 1 AND tags IS NOT NULL AND tags != ""');

    const tagCount = {};
    docs.forEach(doc => {
      if (doc.tags) {
        doc.tags.split(',').forEach(tag => {
          const trimmedTag = tag.trim();
          if (trimmedTag) {
            tagCount[trimmedTag] = (tagCount[trimmedTag] || 0) + 1;
          }
        });
      }
    });

    const tags = Object.entries(tagCount)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 20);

    res.json(tags);
  } catch (error) {
    console.error('Get tags error:', error);
    res.status(500).json({ error: 'Failed to get tags' });
  }
});

// Get stats
router.get('/meta/stats', async (req, res) => {
  try {
    const docCount = await queryOne('SELECT COUNT(*) as count FROM documents WHERE is_published = 1');
    const userCount = await queryOne('SELECT COUNT(*) as count FROM users');
    const categoryCount = await queryOne('SELECT COUNT(*) as count FROM categories');
    const totalViews = await queryOne('SELECT SUM(view_count) as total FROM documents');

    res.json({
      documents: docCount?.count || 0,
      users: userCount?.count || 0,
      categories: categoryCount?.count || 0,
      views: totalViews?.total || 0
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ error: 'Failed to get stats' });
  }
});

module.exports = router;