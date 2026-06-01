/**
 * Rate Limiting Middleware
 * Protects sensitive APIs from abuse
 */

// Simple in-memory rate limiter (for production, use Redis)
const rateLimitStore = new Map();

// Clean up old entries every 5 minutes
setInterval(() => {
    const now = Date.now();
    for (const [key, data] of rateLimitStore.entries()) {
        if (now - data.startTime > 60000) {
            rateLimitStore.delete(key);
        }
    }
}, 5 * 60 * 1000);

/**
 * Create a rate limiter middleware
 * @param {Object} options - Configuration options
 * @param {number} options.windowMs - Time window in milliseconds (default: 60000)
 * @param {number} options.max - Maximum requests per window (default: 100)
 * @param {string} options.keyGenerator - Key generator function (default: IP-based)
 */
function createRateLimiter(options = {}) {
    const {
        windowMs = 60000,
        max = 100,
        keyGenerator = (req) => req.ip || req.connection?.remoteAddress || 'unknown',
        message = '请求过于频繁，请稍后再试'
    } = options;

    return (req, res, next) => {
        const key = keyGenerator(req);
        const now = Date.now();

        let record = rateLimitStore.get(key);

        if (!record || now - record.startTime > windowMs) {
            // New window
            record = { count: 1, startTime: now };
            rateLimitStore.set(key, record);
        } else {
            record.count++;
        }

        // Set rate limit headers
        res.setHeader('X-RateLimit-Limit', max);
        res.setHeader('X-RateLimit-Remaining', Math.max(0, max - record.count));
        res.setHeader('X-RateLimit-Reset', Math.ceil((record.startTime + windowMs) / 1000));

        if (record.count > max) {
            console.warn(`[RateLimit] Exceeded for ${key}: ${record.count}/${max}`);
            return res.status(429).json({
                success: false,
                error: {
                    code: 'RATE_LIMIT_EXCEEDED',
                    message,
                    retryAfter: Math.ceil((record.startTime + windowMs - now) / 1000)
                }
            });
        }

        next();
    };
}

// Pre-configured limiters for different use cases
const limiters = {
    // General API: 100 requests per minute
    general: createRateLimiter({ windowMs: 60000, max: 100 }),

    // Auth APIs: 10 attempts per minute (login, register, password reset)
    auth: createRateLimiter({
        windowMs: 60000,
        max: 10,
        message: '登录尝试过于频繁，请1分钟后再试'
    }),

    // File upload: 20 uploads per minute
    upload: createRateLimiter({
        windowMs: 60000,
        max: 20,
        message: '文件上传过于频繁，请稍后再试'
    }),

    // AI/LLM APIs: 30 requests per minute
    ai: createRateLimiter({
        windowMs: 60000,
        max: 30,
        message: 'AI请求过于频繁，请稍后再试'
    }),

    // Workflow submit: 10 per minute
    workflow: createRateLimiter({
        windowMs: 60000,
        max: 10,
        message: '审批提交过于频繁，请稍后再试'
    }),

    // Urge/notification: 5 per minute per user
    urge: createRateLimiter({
        windowMs: 60000,
        max: 5,
        keyGenerator: (req) => `urge_${req.user?.id || req.ip}`,
        message: '催办操作过于频繁，请稍后再试'
    })
};

module.exports = {
    createRateLimiter,
    limiters
};
