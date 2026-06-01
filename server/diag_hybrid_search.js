/**
 * 混合搜索诊断脚本 (Hybrid Search Diagnostic)
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env'), override: true });
const { initDatabase } = require('./db');
const rag = require('./services/rag-pgvector');

async function runTest() {
    await initDatabase();
    await rag.initVectorDB();

    // 测试关键词：使用文档标题中的特定部分
    const query = "成都市移动源4期";
    console.log(`🔍 测试查询: "${query}"`);

    const results = await rag.vectorSearch(query, 5);

    console.log('\n--- 混合搜索结果 ---');
    results.forEach((res, i) => {
        console.log(`${i + 1}. [${res.metadata?.title || '未知'}]`);
        console.log(`   总分: ${res.score.toFixed(4)} (向量: ${res.vector_score.toFixed(4)}, 关键词: ${res.keyword_score.toFixed(4)})`);
        console.log(`   文本片段: ${res.chunk_text.substring(0, 100)}...`);
        console.log('---');
    });

    process.exit(0);
}

runTest();
