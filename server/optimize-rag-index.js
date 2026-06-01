require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const rag = require('./services/rag');

async function main() {
    console.log('🚀 开始升级RAG知识库索引 (NotebookLM模式)...');

    if (!rag.available) {
        console.error('❌ RAG服务不可用，请检查相关配置');
        process.exit(1);
    }

    try {
        console.log('📦 连接向量数据库...');
        await rag.initVectorDB();

        console.log('🔄 开始重建全量文档索引（应用新的语义分块策略）...');
        const result = await rag.indexAllDocuments();

        if (result.success) {
            console.log(`\n✅ 知识库升级完成!`);
            console.log(`📚 共处理文档: ${result.total}`);
            console.log(`✨ 成功索引: ${result.indexed}`);
            console.log(`💡 新索引已包含Markdown章节上下文信息，检索精度大幅提升。`);
        } else {
            console.error('❌ 索引过程出错:', result.error);
        }
    } catch (error) {
        console.error('❌ 脚本执行失败:', error);
    }

    process.exit(0);
}

main();
