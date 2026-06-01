/**
 * 结构化指标提取诊断脚本
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env'), override: true });
const { initDatabase, query } = require('./db');
const rag = require('./services/rag-pgvector');

async function runTest() {
    await initDatabase();
    await rag.initVectorDB();

    console.log('🚀 开始结构化指标提取深度测试...');

    // 测试文本：包含典型的移动源报告指标
    const testTitle = "2025年第4期移动源分析周报";
    const testText = `
  一、机动车保有量情况
  截至2025年2月20日，全市机动车保有量为620.5万辆，较去年同期增加15.2万辆。
  本周新注册机动车1.2万辆，环比下降5.4%。
  其中，新能源汽车保有量达到95.8万辆，渗透率提升至15.4%。
  
  二、路检抽测情况
  本周抽测柴油车5432辆，发现排放超标车辆120辆，不合格率为2.2%。
  `;

    console.log('📝 测试输入文本:', testText);

    // 1. 模拟索引过程中的提取
    const { extractMetrics, saveMetrics } = require('./services/metricExtractor');
    const metrics = await extractMetrics(testText, testTitle);

    console.log('\n💎 AI 提取到的指标:');
    console.log(JSON.stringify(metrics, null, 2));

    // 2. 检查数值转换是否正确 (例如 "620.5万" -> 6205000)
    const isValueParsed = metrics.some(m => m.metric_value > 1000000);
    console.log(isValueParsed ? '✅ 数值万位转换成功' : '⚠️ 数值万位转换未检测到或失败');

    // 3. 模拟保存并查询
    const tempDocId = 'test-metric-doc-' + Date.now();
    // 注意：此处如果 documents 表里没有对应的 ID，可能会违反外键约束
    // 我们先尝试插入一个临时文档
    try {
        await query("INSERT INTO documents (id, title, content) VALUES ($1, $2, $3)", [tempDocId, testTitle, testText]);
        await saveMetrics(require('./db'), tempDocId, metrics);

        const dbMetrics = await query("SELECT * FROM document_metrics WHERE document_id = $1", [tempDocId]);
        console.log(`\n✅ 数据库保存成功！共存入 ${dbMetrics.length} 条记录。`);
    } catch (err) {
        console.warn(`⚠️ 数据库操作警告: ${err.message}`);
    }

    process.exit(0);
}

runTest();
