/**
 * 记忆智能体 (MemoryAgent) 性能验证脚本
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env'), override: true });
const { initDatabase, queryOne } = require('./db');
const { initRedis, getRedis } = require('./db/redis');
const memoryService = require('./services/memoryService');

async function runTest() {
    await initDatabase();
    initRedis();

    const redis = getRedis();
    if (!redis) {
        console.error('❌ Redis 未运行，请确保 Redis 已启动后重试。');
        // process.exit(1); 
    }

    console.log('🚀 开始 MemoryAgent 性能测试...');

    // 1. 准备测试数据
    const testConvId = 'perf-test-' + Date.now();
    console.log(`📝 测试对话 ID: ${testConvId}`);

    // 2. 测试写入性能 (L1 + L2)
    console.time('首次写入 (L1+L2)');
    await memoryService.saveMessage(testConvId, { role: 'user', content: '你好，这是性能测试的第一条消息' });
    console.timeEnd('首次写入 (L1+L2)');

    // 3. 测试读取性能 (应该是 L1 命中)
    console.time('L1 缓存读取');
    const historyL1 = await memoryService.getHistory(testConvId, 1);
    console.timeEnd('L1 缓存读取');
    console.log(`   消息内容: ${historyL1[0]?.content}`);

    // 4. 验证数据一致性
    const dbCheck = await queryOne('SELECT content FROM ai_messages WHERE conversation_id = $1', [testConvId]);
    console.log(dbCheck ? `✅ Postgres 持久化成功: ${dbCheck.content}` : '❌ Postgres 持久化失败');

    // 5. 模拟缓存失效后的回填
    if (redis) {
        console.log('\n🧹 模拟 Redis 缓存失效...');
        await redis.del(`chat_memory:${testConvId}`);

        console.time('L2 (Postgres) 读取并回填');
        const historyL2 = await memoryService.getHistory(testConvId, 1);
        console.timeEnd('L2 (Postgres) 读取并回填');

        const isBackfilled = await redis.exists(`chat_memory:${testConvId}`);
        console.log(isBackfilled ? '✅ 缓存自动回填完成' : '❌ 缓存回填失败');
    }

    process.exit(0);
}

runTest();
