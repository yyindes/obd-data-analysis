/**
 * 重建文档内容脚本
 * 从 document_embeddings 表聚合分块文本，恢复到 documents.content
 */

// 加载环境变量（从项目根目录）
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const db = require('./db/index');

async function rebuildDocumentContent() {
    console.log('🔧 开始重建文档内容...\n');

    try {
        // 初始化数据库连接
        await db.initDatabase();
        console.log('✅ 数据库连接成功\n');
        // 1. 获取所有有向量索引但content为空的文档
        const emptyDocs = await db.query(`
      SELECT DISTINCT de.document_id, de.metadata->>'title' as title
      FROM document_embeddings de
      LEFT JOIN documents d ON de.document_id = d.id
      WHERE d.content IS NULL OR d.content = '' OR LENGTH(d.content) < 100
    `);

        console.log(`📋 发现 ${emptyDocs.length} 个需要重建内容的文档\n`);

        if (emptyDocs.length === 0) {
            // 检查是否有任何向量数据
            const totalEmbeddings = await db.queryOne('SELECT COUNT(*) as count FROM document_embeddings');
            console.log(`向量索引总数: ${totalEmbeddings?.count || 0}`);

            const totalDocs = await db.queryOne('SELECT COUNT(*) as count FROM documents');
            console.log(`文档总数: ${totalDocs?.count || 0}`);

            const docsWithContent = await db.queryOne('SELECT COUNT(*) as count FROM documents WHERE content IS NOT NULL AND LENGTH(content) > 100');
            console.log(`有内容的文档: ${docsWithContent?.count || 0}`);

            return;
        }

        let rebuilt = 0;
        let failed = 0;

        for (const doc of emptyDocs) {
            try {
                // 2. 从 document_embeddings 聚合完整内容
                const chunks = await db.query(`
          SELECT chunk_text, chunk_index, metadata
          FROM document_embeddings
          WHERE document_id = $1
          ORDER BY chunk_index ASC
        `, [doc.document_id]);

                if (chunks.length === 0) {
                    console.log(`⚠️ [${doc.title}] 无分块数据`);
                    continue;
                }

                // 3. 合并分块（去除开头的标题/分类信息，避免重复）
                let fullContent = '';
                for (const chunk of chunks) {
                    let text = chunk.chunk_text || '';

                    // 第一个分块可能包含标题元数据，需要清理
                    if (chunk.chunk_index === 0) {
                        // 移除 "标题：xxx\n分类：xxx\n标签：xxx\n\n" 格式的头部
                        text = text.replace(/^标题：.*?\n分类：.*?\n标签：.*?\n\n?/s, '');
                    }

                    fullContent += text + '\n\n';
                }

                fullContent = fullContent.trim();

                if (fullContent.length < 50) {
                    console.log(`⚠️ [${doc.title}] 内容过短 (${fullContent.length}字)`);
                    continue;
                }

                // 4. 更新到 documents.content
                // 先检查文档是否存在
                const existingDoc = await db.queryOne('SELECT id FROM documents WHERE id = $1', [doc.document_id]);

                if (existingDoc) {
                    await db.run(`
            UPDATE documents 
            SET content = $1, updated_at = NOW()
            WHERE id = $2
          `, [fullContent, doc.document_id]);

                    console.log(`✅ [${doc.title}] 重建成功 (${fullContent.length}字, ${chunks.length}分块)`);
                    rebuilt++;
                } else {
                    // 文档不存在，创建新记录
                    const metadata = chunks[0]?.metadata || {};
                    await db.run(`
            INSERT INTO documents (id, title, content, created_at, updated_at)
            VALUES ($1, $2, $3, NOW(), NOW())
          `, [doc.document_id, metadata.title || doc.title || '未命名文档', fullContent]);

                    console.log(`🆕 [${doc.title}] 创建新文档 (${fullContent.length}字)`);
                    rebuilt++;
                }

            } catch (err) {
                console.error(`❌ [${doc.title}] 重建失败:`, err.message);
                failed++;
            }
        }

        console.log(`\n📊 重建完成: 成功 ${rebuilt}, 失败 ${failed}`);

    } catch (error) {
        console.error('重建过程出错:', error);
    }

    process.exit(0);
}

rebuildDocumentContent();
