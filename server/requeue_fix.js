
const { initDatabase, query } = require('./db');
const { initQueue, addBatchToQueue } = require('./services/reparseQueue');

async function run() {
    console.log('📦 正在初始化数据库...');
    await initDatabase();

    console.log('📋 正在连接队列...');
    const q = initQueue();

    console.log('🧹 正在清理失败的任务...');
    await q.clean(0, 'failed');

    console.log('🔍 查找尚未解析的文档...');
    // 查找内容为空或者解析版本低于当前版本的文档
    const docs = await query("SELECT id FROM documents WHERE content IS NULL OR content = ''");
    console.log(`Found ${docs.length} docs to process`);

    if (docs.length > 0) {
        const ids = docs.map(d => d.id);
        console.log(`🚀 正在将 ${ids.length} 个文档加入队列...`);
        await addBatchToQueue(ids);
        console.log('✅ 重新加入队列成功');
    } else {
        console.log('✨ 所有文档已解析完成，无需重新加入队列');
    }

    process.exit(0);
}

run().catch(e => {
    console.error('❌ 执行失败:', e);
    process.exit(1);
});
