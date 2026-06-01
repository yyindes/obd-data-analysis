/**
 * 知识关联智能体 (Knowledge Linker)
 * 作用：分析文档间的逻辑关联，构建知识拓扑
 */

const { callModel, MODELS } = require('./modelRouter');
const taskRegistry = require('./taskRegistry');
const db = require('../db');

/**
 * 发现新文档与库中现有文档的关联
 * @param {string} docId - 新文档ID
 * @param {string} title - 新文档标题
 * @param {string} content - 新文档内容摘要
 * @param {string} categoryId - 分类ID（缩小搜索范围）
 */
const discoverLinks = async (docId, title, content, categoryId) => {
    try {
        console.log(`🔗 知识关联：开始为文档 [${title}] 寻找关联...`);

        // 1. 获取同分类下的其他文档
        const existingDocs = await db.query(`
      SELECT id, title, summary, LEFT(content, 2000) as content_sample
      FROM documents 
      WHERE id != $1 AND category_id = $2
      ORDER BY created_at DESC
      LIMIT 10
    `, [docId, categoryId]);

        if (existingDocs.length === 0) return;

        // 注册关联任务
        const taskId = taskRegistry.registerTask('link_discovery', docId, `构建知识关联: ${title}`);

        for (const targetDoc of existingDocs) {
            // 2. 调用AI判定两个文档的关系
            const relation = await analyzeRelationship(
                { title, content: content.substring(0, 1500) },
                { title: targetDoc.title, content: targetDoc.content_sample || targetDoc.summary }
            );

            if (relation && relation.link_type !== 'NONE' && relation.confidence > 0.6) {
                // 3. 再次检查文档是否存在 (防止竞态条件：处理期间文档被删)
                const docExists = await db.queryOne('SELECT id FROM documents WHERE id = $1', [docId]);
                if (!docExists) {
                    console.log(`⚠️ 关联终止：文档 [${docId}] 已不存在`);
                    return;
                }

                // 3.1 存储关联
                await db.run(`
          INSERT INTO document_links (source_doc_id, target_doc_id, link_type, reason, confidence)
          VALUES ($1, $2, $3, $4, $5)
          ON CONFLICT (source_doc_id, target_doc_id, link_type) DO UPDATE
          SET reason = EXCLUDED.reason, confidence = EXCLUDED.confidence
        `, [docId, targetDoc.id, relation.link_type, relation.reason, relation.confidence]);

                console.log(`   ✅ 发现关联: [${title}] --(${relation.link_type})--> [${targetDoc.title}] (置信度: ${relation.confidence})`);
            }
        }

        taskRegistry.completeTask(taskId, { found_links: existingDocs.length }); // Simplified stats
    } catch (error) {
        console.error('⚠️ 发现关联失败:', error.message);
    }
};

/**
 * 分析两篇文档的逻辑关系
 */
async function analyzeRelationship(docA, docB) {
    const prompt = `你是一个知识图谱专家。请分析以下两篇文档之间的逻辑关系。

## 文档 A:
标题: ${docA.title}
内容摘要: ${docA.content}

## 文档 B:
标题: ${docB.title}
内容摘要: ${docB.content}

## 请判定两者的关系，必须从以下类型中选择:
- REFERENCE: A引用或提到了B
- UPDATE: A是B的更新版本或后续修正
- SUPPLEMENT: A对B进行了补充说明
- CONFLICT: A与B的部分内容存在冲突
- NONE: 无明显直接逻辑关联

## 请按以下格式回复 (JSON):
{
  "link_type": "上述类型之一",
  "reason": "简短的判定理由",
  "confidence": 0到1之间的置信度
}`;

    try {
        const aiResponse = await callModel(MODELS.DEEP, [
            { role: 'system', content: 'You are a knowledge graph expert. Output valid JSON only.' },
            { role: 'user', content: prompt }
        ], { temperature: 0.1, format: 'json' });

        return JSON.parse(aiResponse);
    } catch (e) {
        return null;
    }
}

module.exports = {
    discoverLinks
};
