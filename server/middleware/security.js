/**
 * 安全中间件 - 配置限流策略
 * 保护服务器免受暴力破解和拒绝服务攻击 (DoS)
 */
const rateLimit = require('express-rate-limit');

// 1. 通用 API 限流 (基础保护)
const generalLimiter = rateLimit({
    windowMs: 5 * 60 * 1000, // 5 分钟
    max: 500, // 每个 IP 限制 500 个请求 (安全阈值)
    message: {
        success: false,
        error: '请求过于频繁，请稍后再试。'
    },
    standardHeaders: true,
    legacyHeaders: false,
});

// 2. 身份验证限流 (防暴力破解)
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 分钟
    max: 20, // 每个 IP 限制 20 次尝试
    message: {
        success: false,
        error: '登录尝试过多，账号已锁定 15 分钟。'
    }
});

// 3. AI 接口限流 (昂贵资源保护)
const aiLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 分钟
    max: 30, // 增加到 30 次请求
    message: {
        success: false,
        error: 'AI 思考压力过大，请稍等片刻再提问。'
    }
});

module.exports = {
    generalLimiter,
    authLimiter,
    aiLimiter
};
