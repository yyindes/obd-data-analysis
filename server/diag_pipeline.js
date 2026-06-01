/**
 * 管道深度诊断脚本 (Deep Pipeline Diagnostic)
 */
/**
 * 管道深度诊断脚本 (Deep Pipeline Diagnostic)
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env'), override: true });
const { initDatabase, query, queryOne } = require('./db');
const rag = require('./services/rag');

async function runDiagnostic() {
    console.log('🚀 启动智能体流水线深度诊断...');

    try {
        // 1. 初始化
        await initDatabase();
        await rag.initVectorDB();

        // 2. 获取一个测试文档
        const testDoc = await queryOne('SELECT id, title, category_id FROM documents WHERE content IS NOT NULL LIMIT 1');
        if (!testDoc) {
            console.log('❌ 错误：库中没有带内容的测试文档。');
            process.exit(1);
        }
        console.log(`📝 测试目标: [${testDoc.title}] (ID: ${testDoc.id})`);

        // 3. 触发流水线 (内部包含 Enhancer, Validator, Linker)
        console.log('💎 触发索引流水线 (Agent Processing)...');
        const startTime = Date.now();
        const result = await rag.indexSingleDocument(testDoc.id);
        const duration = (Date.now() - startTime) / 1000;

        if (result.success) {
            console.log(`✅ 流水线运行成功！耗时: ${duration.toFixed(2)}s`);
            console.log(`📦 分块总数: ${result.chunks}`);

            // 4. 验证数据库结果
            // 验证增强问题记录
            const embedCount = await queryOne(`
        SELECT COUNT(*) as count 
        FROM document_embeddings 
        WHERE document_id = $1 AND metadata->>'type' = 'question'
      `, [testDoc.id]);
            console.log(`📎 生成的增强问题数量: ${embedCount.count}`);

            // 验证信任分数
            const trustScoreSample = await queryOne(`
        SELECT metadata->>'trust_score' as score 
        FROM document_embeddings 
        WHERE document_id = $1 AND metadata->>'type' = 'question' 
        LIMIT 1
      `, [testDoc.id]);
            console.log(`⚖️ 质量自检信誉分 (采样): ${trustScoreSample?.score || 'N/A'}`);

            // 验证知识关联
            const linkCount = await queryOne(`
        SELECT COUNT(*) as count FROM document_links WHERE source_doc_id = $1
      `, [testDoc.id]);
            console.log(`🔗 发现的知识关联数量: ${linkCount.count}`);

        } else {
            console.log('❌ 流水线运行失败:', result.error);
        }

    } catch (error) {
        console.error('💥 诊断过程中发生崩溃:', error);
    } finally {
        process.exit(0);
    }
}

runDiagnostic();
