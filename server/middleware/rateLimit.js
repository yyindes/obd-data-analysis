/**
 * Rate Limiting Middleware
 * 防止 API 滥用和 DDoS 攻击
 */

const rateLimit = require('express-rate-limit');
let RedisStore;

try {
    RedisStore = require('rate-limit-redis').default;
} catch (e) {
    console.log('[RateLimit] Redis store not available, using memory store');
}

const { getRedis } = require('../db/redis');

/**
 * 创建 Rate Limiter
 * @param {Object} options 配置选项
 */
function createRateLimiter(options = {}) {
    const {
        windowMs = 60 * 1000,     // 1分钟窗口
        max = 100,                 // 最大请求数
        message = '请求过于频繁，请稍后再试',
        keyPrefix = 'rl:',
        skipFailedRequests = false,
        skipSuccessfulRequests = false
    } = options;

    const limiterOptions = {
        windowMs,
        max,
        message: { error: message, retryAfter: Math.ceil(windowMs / 1000) },
        standardHeaders: true,
        legacyHeaders: false,
        skipFailedRequests,
        skipSuccessfulRequests,
        keyGenerator: (req) => {
            // 使用用户ID（如果已认证）或IP地址
            return req.user?.id ? `user:${req.user.id}` : req.ip;
        }
    };

    // 如果 Redis 可用，使用 Redis 存储
    const redis = getRedis();
    if (redis && RedisStore) {
        limiterOptions.store = new RedisStore({
            sendCommand: (...args) => redis.call(...args),
            prefix: keyPrefix
        });
        console.log('[RateLimit] Using Redis store');
    } else {
        console.log('[RateLimit] Using memory store');
    }

    return rateLimit(limiterOptions);
}

// 预定义的限流器

// 通用 API 限流: 100次/分钟
const apiLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 100,
    keyPrefix: 'rl:api:'
});

// 认证相关限流: 10次/分钟 (防止暴力破解)
const authLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 10,
    message: '登录尝试过于频繁，请1分钟后再试',
    keyPrefix: 'rl:auth:'
});

// AI 对话限流: 30次/分钟 (考虑到AI调用成本)
const aiLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 30,
    message: 'AI 请求过于频繁，请稍后再试',
    keyPrefix: 'rl:ai:'
});

// 文件上传限流: 20次/分钟
const uploadLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 20,
    message: '上传请求过于频繁，请稍后再试',
    keyPrefix: 'rl:upload:'
});

// 严格限流: 5次/分钟 (用于敏感操作)
const strictLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 5,
    message: '操作过于频繁，请稍后再试',
    keyPrefix: 'rl:strict:'
});

module.exports = {
    createRateLimiter,
    apiLimiter,
    authLimiter,
    aiLimiter,
    uploadLimiter,
    strictLimiter
};
