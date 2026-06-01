/**
 * Website Service - 官网独立服务
 * 端口: 3001
 * 功能: 官网 API、页面配置、新闻、公告等
 * 
 * 启动: node server/services/website/index.js
 * 或者: pm2 start ecosystem.config.js --only website-srv
 */

require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '..', '.env'), override: true });

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const path = require('path');

// 共享模块
const { initDatabase } = require('../../db');
const { initRedis } = require('../../db/redis');
const { initCache } = require('../../services/cache');
const { generalLimiter } = require('../../middleware/security');
const errorHandler = require('../../middleware/errorHandler');
const { logger } = require('../../services/logger');

const app = express();
const PORT = process.env.WEBSITE_PORT || 3001;

// ============================================
// 中间件
// ============================================
app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
}));
app.use(compression());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(generalLimiter);

// 请求日志
app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
        const duration = Date.now() - start;
        if (duration > 1000) {
            logger.warn(`[Website] Slow request: ${req.method} ${req.originalUrl} ${duration}ms`);
        }
    });
    next();
});

// ============================================
// 路由
// ============================================

// 健康检查
app.get('/api/health', (req, res) => {
    res.json({
        service: 'website',
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

// 加载官网路由
const websiteRoutes = require('../../routes/website');
app.use('/api/website', websiteRoutes);

// 加载设置路由（公共配置）
const settingsRoutes = require('../../routes/settings');
app.use('/api/settings', settingsRoutes);

// 静态文件
app.use('/uploads', express.static(path.join(__dirname, '..', '..', 'uploads')));

// 错误处理
app.use(errorHandler);

// ============================================
// 启动服务
// ============================================
async function start() {
    try {
        // 初始化数据库
        await initDatabase();
        logger.info('[Website] Database connected');

        // 初始化 Redis
        await initRedis();
        logger.info('[Website] Redis connected');

        // 初始化缓存
        await initCache();
        logger.info('[Website] Cache initialized');

        // 启动服务器
        app.listen(PORT, () => {
            console.log('\n========================================');
            console.log('  Website Service Started');
            console.log('========================================');
            console.log(`  Local:   http://localhost:${PORT}`);
            console.log(`  API:     http://localhost:${PORT}/api/website`);
            console.log(`  Health:  http://localhost:${PORT}/api/health`);
            console.log('========================================\n');
        });
    } catch (error) {
        logger.error('[Website] Failed to start:', error);
        process.exit(1);
    }
}

// 优雅关闭
process.on('SIGTERM', () => {
    logger.info('[Website] Shutting down...');
    process.exit(0);
});

start();

module.exports = app;
