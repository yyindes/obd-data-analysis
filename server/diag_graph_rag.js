/**
 * Graph-RAG & Reranker 深度验证脚本
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env'), override: true });
const { initDatabase, query } = require('./db');
const rag = require('./services/rag-pgvector');

async function runVerification() {
    await initDatabase();
    await rag.initVectorDB();

    console.log('🚀 开始 Graph-RAG 与 Reranker 深度验证...');

    // 1. 模拟创建一个知识关联
    // 假设：文档 A 更新了 文档 B
    // 我们手动寻找两个文档 ID 进行关联
    const docs = await query('SELECT id, title FROM documents LIMIT 2');
    if (docs.length < 2) {
        console.log('⚠️ 文档数量不足，无法通过关联测试。跳过图谱验证。');
    } else {
        const docA = docs[0].id;
        const docB = docs[1].id;
        console.log(`🔗 建立模拟关联: [${docs[0].title}] -> UPDATE -> [${docs[1].title}]`);

        await query('DELETE FROM document_links WHERE source_doc_id = $1 AND target_doc_id = $2', [docA, docB]);
        await query(`
      INSERT INTO document_links (source_doc_id, target_doc_id, link_type, reason, confidence)
      VALUES ($1, $2, 'UPDATE', '测试关联：新旧版本迭代', 1.0)
    `, [docA, docB]);

        console.log('✅ 关联建立成功。');

        // 2. 执行检索，查看是否拉取了关联文档的内容
        console.log(`\n🔍 检索主文档: "${docs[0].title.substring(0, 20)}..."`);
        const ctx = await rag.getRelevantContext(docs[0].title, 1);

        const hasLinked = ctx.context.includes('关联补充');
        console.log(hasLinked ? '✅ 成功拉取到关联文档内容！' : '❌ 未发现关联文档内容。');
        console.log(`检索到的来源数量: ${ctx.sources.length}`);
        console.log(`最终上下文块数量: ${ctx.context.split('---').length}`);
    }

    process.exit(0);
}

runVerification();
