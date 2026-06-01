/**
 * Redis 数据库连接层
 * 增强：重连机制和连接状态监控
 */
const Redis = require('ioredis');

let redis = null;
let isConnected = false;

/**
 * 初始化 Redis 连接
 */
function initRedis() {
    const host = process.env.REDIS_HOST || 'localhost';
    const port = process.env.REDIS_PORT || 6379;

    try {
        redis = new Redis({
            host,
            port,
            retryStrategy(times) {
                if (times > 10) {
                    console.warn('⚠️ [Redis] 重连次数过多，停止重连');
                    return null; // 停止重连
                }
                const delay = Math.min(times * 500, 5000);
                console.log(`🔄 [Redis] 尝试重连... (${times}/10)`);
                return delay;
            },
            maxRetriesPerRequest: 3,
            enableReadyCheck: true,
            reconnectOnError(err) {
                const targetErrors = ['READONLY', 'ECONNRESET', 'ECONNREFUSED'];
                if (targetErrors.some(e => err.message.includes(e))) {
                    return true; // 触发重连
                }
                return false;
            }
        });

        redis.on('connect', () => {
            isConnected = true;
            console.log('✅ Redis 数据库连接成功');
        });

        redis.on('ready', () => {
            isConnected = true;
        });

        redis.on('error', (err) => {
            // 只记录日志，不抛出错误导致进程崩溃
            console.warn('⚠️ [Redis] 连接错误 (MemoryAgent 将回退到 Postgres):', err.message);
        });

        redis.on('close', () => {
            isConnected = false;
            console.log('🔌 [Redis] 连接已关闭');
        });

        redis.on('reconnecting', (delay) => {
            console.log(`🔄 [Redis] 正在重连...`);
        });

        return redis;
    } catch (error) {
        console.error('❌ Redis 初始化失败:', error.message);
        return null;
    }
}

/**
 * 获取 Redis 实例
 */
function getRedis() {
    return redis;
}

/**
 * 检查 Redis 连接状态
 */
function isRedisConnected() {
    return isConnected && redis && redis.status === 'ready';
}

module.exports = {
    initRedis,
    getRedis,
    isConnected: isRedisConnected
};
