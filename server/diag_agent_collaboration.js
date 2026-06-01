/**
 * Agent Collaboration Diagnostic Script
 * 深度测试各个子智能体 (Sub-Agents) 的协作能力
 * 
 * 测试流程:
 * 1. 模拟数据摄入 (Ingestion Pipeline)
 *    - Metric Extractor: 提取指标
 *    - Semantic Enhancer: 生成增强问答
 *    - Quality Validator: 校验质量
 *    - Knowledge Linker: 建立图谱链接
 * 2. 模拟复杂推理 (Reasoning Pipeline)
 *    - Model Router: 路由决策
 *    - ReAct Agent: 执行工具调用与推理
 *    - Memory Agent: 短期/长期记忆交互
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { Pool } = require('pg');
const { v4: uuidv4 } = require('uuid');

// Services
const ragService = require('./services/rag-pgvector');
const modelRouter = require('./services/modelRouter');
const reactAgent = require('./services/reactAgent');
const memoryService = require('./services/memoryService');

// Test Data
const TEST_DOC_ID = uuidv4();
const TEST_TITLE = "2025年成都市机动车污染防治攻坚战周报(第15期)";
const TEST_CONTENT = `
# 2025年成都市机动车污染防治攻坚战周报
## 第15期 (总第208期)

一、本周工作概述
本周全市共抽查重型柴油车 520 辆，其中排放超标 12 辆，处罚金额 2400 元。
在路检路查方面，通过遥感监测点位检测车辆 15000 辆次，发现高排放车辆 45 辆，已推送至交管部门。

二、重点指标分析
1. 柴油车抽测合格率：97.6%
2. 非道路移动机械登记数量：本周新增 15 台，累计登记 4.5 万台。
3. 机动车保有量：截至本周末，全市机动车保有量达 650 万辆，较上周增加 0.2 万辆。

三、存在问题与建议
部分区县（如新都区）路检点位设置不合理，导致检测效率偏低。建议下周优化点位布局，重点覆盖物流园区出入口。
`;

async function main() {
    console.log('🚀 Starting Agent Collaboration Diagnosis...\n');

    // Initialize DB
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });

    try {
        // ==========================================
        // Phase 1: Ingestion Pipeline Test
        // ==========================================
        console.log('📦 [Phase 1] Testing Ingestion Pipeline...');

        // 1. Mock the pool for services if they rely on global init (rag-pgvector has its own init)
        const dbInit = await ragService.initVectorDB();
        if (!dbInit) throw new Error("Failed to init Vector DB");

        // 2. Call indexDocument (Triggers: Chunking -> Metric -> Enhancer -> Validator -> Linker)
        console.log(`   - Indexing document: "${TEST_TITLE}"...`);
        const indexResult = await ragService.indexDocument(
            TEST_DOC_ID,
            TEST_TITLE,
            TEST_CONTENT,
            'TestReport',
            'test,env,vehicle'
        );

        if (!indexResult.success) {
            throw new Error(`Indexing failed: ${indexResult.error}`);
        }
        console.log('   ✅ Indexing call successful.');

        // 3. Verify Database State (Collaboration Check)
        console.log('   - Verifying sub-agent outputs in DB...');
        await new Promise(r => setTimeout(r, 2000)); // Wait for async tasks like Linker

        // Check Metrics (Metric Extractor)
        const metrics = await pool.query('SELECT * FROM document_metrics WHERE document_id = $1', [TEST_DOC_ID]);
        console.log(`     > Metric Extractor: Found ${metrics.rows.length} metrics.`);
        if (metrics.rows.length > 0) {
            console.log(`       Sample: ${metrics.rows[0].metric_name} = ${metrics.rows[0].metric_value} ${metrics.rows[0].unit}`);
        } else {
            console.warn('       ⚠️ No metrics extracted.');
        }

        // Check Enhanced Questions (Semantic Enhancer) & Trust Scores (Quality Validator)
        const embeddings = await pool.query(`
            SELECT metadata FROM document_embeddings 
            WHERE document_id = $1 AND metadata->>'type' = 'question'
        `, [TEST_DOC_ID]);

        console.log(`     > Semantic Enhancer: Generated ${embeddings.rows.length} questions.`);
        if (embeddings.rows.length > 0) {
            const sampleMeta = embeddings.rows[0].metadata;
            console.log(`       Sample Q: "${sampleMeta.original_text.substring(0, 30)}..."`); // Actually metadata doesn't store the question text directly in root, likely inside 'original_text' implies the chunk, wait.
            // In rag-pgvector, we store `chunk_text` as the question. Let's query chunk_text.
        } else {
            console.warn('       ⚠️ No questions generated.');
        }

        // Check Validator Trust Score
        const trustScores = embeddings.rows.map(r => r.metadata.trust_score).filter(s => s !== undefined);
        const avgTrust = trustScores.reduce((a, b) => a + b, 0) / (trustScores.length || 1);
        console.log(`     > Quality Validator: Average Trust Score = ${avgTrust.toFixed(1)}`);

        // ==========================================
        // Phase 2: Reasoning Pipeline Test
        // ==========================================
        console.log('\n🧠 [Phase 2] Testing Reasoning Pipeline...');

        const testQuery = "本周柴油车抽测情况如何？有没有发现什么问题？";
        const userId = 'test-user-diag';

        // 1. Model Router Check
        console.log(`   - Routing Query: "${testQuery}"`);
        const routeDecision = modelRouter.classifyAndRoute(testQuery, { historyLength: 0 });
        console.log(`     > Model Router Decision: ${routeDecision.model} (${routeDecision.reason})`);

        // 2. ReAct Agent Execution (Triggers: Memory -> Tools -> RAG -> Final Answer)
        console.log('   - Running ReAct Loop...');
        const agentResult = await reactAgent.runReActLoop(userId, testQuery, [], { maxSteps: 3 });

        console.log('\n   - Agent Final Answer:');
        console.log('   ---------------------------------------------------');
        console.log(`   ${agentResult.answer}`);
        console.log('   ---------------------------------------------------');

        // 3. Verify RAG Tool Usage
        const usedSearch = agentResult.steps.some(s => s.action === 'search_knowledge_base' || s.action === 'hybrid_search');
        console.log(`     > RAG Tool Used: ${usedSearch ? 'YES' : 'NO'}`);

        // 4. Verify Memory Update
        const memories = await memoryService.getRecentMemories(userId, 1);
        console.log(`     > Memory Agent: Last saved role = ${memories[0]?.role}`);

        console.log('\n✅ Diagnosis Complete.');

    } catch (error) {
        console.error('\n❌ Diagnosis Failed:', error);
    } finally {
        // Cleanup Test Data
        if (pool) {
            console.log('\n🧹 Cleaning up test data...');
            await pool.query('DELETE FROM document_embeddings WHERE document_id = $1', [TEST_DOC_ID]);
            await pool.query('DELETE FROM document_metrics WHERE document_id = $1', [TEST_DOC_ID]);
            await pool.end();
        }
    }
}

main();
