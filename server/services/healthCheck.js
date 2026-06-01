/**
 * Enhanced Health Check Service
 * 详细的系统健康状态检查
 */

const { getPool, healthCheck: dbHealthCheck } = require('../db');
const { getRedis } = require('../db/redis');

// Ollama 配置
const OLLAMA_HOST = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';

/**
 * 检查 PostgreSQL 状态
 */
async function checkPostgres() {
    const startTime = Date.now();
    try {
        const result = await dbHealthCheck();
        return {
            status: 'up',
            latency: `${Date.now() - startTime}ms`,
            version: result?.version || 'unknown'
        };
    } catch (error) {
        return {
            status: 'down',
            error: error.message,
            latency: `${Date.now() - startTime}ms`
        };
    }
}

/**
 * 检查 Redis 状态
 */
async function checkRedis() {
    const startTime = Date.now();
    const redis = getRedis();

    if (!redis) {
        return { status: 'disabled', message: 'Redis not configured' };
    }

    try {
        await redis.ping();
        const info = await redis.info('server');
        const versionMatch = info.match(/redis_version:(\S+)/);

        return {
            status: 'up',
            latency: `${Date.now() - startTime}ms`,
            version: versionMatch ? versionMatch[1] : 'unknown'
        };
    } catch (error) {
        return {
            status: 'down',
            error: error.message,
            latency: `${Date.now() - startTime}ms`
        };
    }
}

/**
 * 检查 Ollama 状态
 */
async function checkOllama() {
    const startTime = Date.now();
    try {
        const fetch = (await import('node-fetch')).default;
        const response = await fetch(`${OLLAMA_HOST}/api/tags`, {
            timeout: 5000
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();
        const models = data.models?.map(m => m.name) || [];

        return {
            status: 'up',
            latency: `${Date.now() - startTime}ms`,
            models: models.length,
            modelList: models.slice(0, 5) // 只返回前5个
        };
    } catch (error) {
        return {
            status: 'down',
            error: error.message,
            latency: `${Date.now() - startTime}ms`
        };
    }
}

/**
 * 检查磁盘空间 (简化版)
 */
function checkDiskSpace() {
    try {
        const os = require('os');
        const freemem = os.freemem();
        const totalmem = os.totalmem();

        return {
            status: 'up',
            freeMemory: `${Math.round(freemem / 1024 / 1024)}MB`,
            totalMemory: `${Math.round(totalmem / 1024 / 1024)}MB`,
            usagePercent: `${Math.round((1 - freemem / totalmem) * 100)}%`
        };
    } catch (error) {
        return { status: 'unknown', error: error.message };
    }
}

/**
 * 完整健康检查
 */
async function fullHealthCheck() {
    const startTime = Date.now();

    const [postgres, redis, ollama] = await Promise.all([
        checkPostgres(),
        checkRedis(),
        checkOllama()
    ]);

    const memory = checkDiskSpace();

    // 计算总体状态
    const allUp = postgres.status === 'up' &&
        (redis.status === 'up' || redis.status === 'disabled');

    return {
        status: allUp ? 'healthy' : 'degraded',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        totalLatency: `${Date.now() - startTime}ms`,
        dependencies: {
            postgres,
            redis,
            ollama
        },
        system: memory,
        version: process.env.npm_package_version || '2.0.0'
    };
}

/**
 * 简单健康检查 (快速)
 */
async function simpleHealthCheck() {
    return {
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    };
}

module.exports = {
    fullHealthCheck,
    simpleHealthCheck,
    checkPostgres,
    checkRedis,
    checkOllama
};
