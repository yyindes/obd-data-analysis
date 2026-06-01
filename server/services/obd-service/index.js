/**
 * OBD Service - OBD 数据分析独立服务
 * 端口: 3002
 * 功能: OBD 数据查询、分析、热力图、轨迹等
 * 
 * 启动: node server/services/obd-service/index.js
 * 或者: pm2 start ecosystem.config.js --only obd-srv
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '..', '.env.obd'), override: true });
require('dotenv').config({ path: path.join(__dirname, '..', '..', '..', '.env') });

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');

// 共享模块
const { initDatabase } = require('../../db');
const { initRedis } = require('../../db/redis');
const { initCache } = require('../../services/cache');
const clickhouseService = require('../../services/clickhouse');
const { authenticateToken } = require('../../middleware/auth');
const { generalLimiter } = require('../../middleware/security');
const errorHandler = require('../../middleware/errorHandler');
const { logger } = require('../../services/logger');

const app = express();
const PORT = process.env.OBD_PORT || 3002;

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

// 请求日志（带性能监控）
app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
        const duration = Date.now() - start;
        const level = duration > 5000 ? 'warn' : 'info';
        logger[level](`[OBD] ${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`);
    });
    next();
});

// ============================================
// 路由
// ============================================

// 健康检查（包含 ClickHouse 状态）
app.get('/api/health', async (req, res) => {
    let clickhouseStatus = 'unknown';
    try {
        const ping = await clickhouseService.ping();
        clickhouseStatus = ping ? 'healthy' : 'unhealthy';
    } catch (e) {
        clickhouseStatus = 'error';
    }

    res.json({
        service: 'obd',
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        dependencies: {
            clickhouse: clickhouseStatus
        }
    });
});

// 加载 OBD 路由
const obdRoutes = require('../../routes/obd');
app.use('/api/obd', obdRoutes);

// 错误处理
app.use(errorHandler);

// ============================================
// 启动服务
// ============================================
async function start() {
    try {
        // 初始化数据库
        await initDatabase();
        logger.info('[OBD] PostgreSQL connected');

        // 初始化 Redis
        await initRedis();
        logger.info('[OBD] Redis connected');

        // 初始化缓存
        await initCache();
        logger.info('[OBD] Cache initialized');

        // 初始化 ClickHouse Schema（包含物化视图）
        await clickhouseService.initSchema();
        logger.info('[OBD] ClickHouse schema initialized');

        // 启动服务器
        app.listen(PORT, () => {
            console.log('\n========================================');
            console.log('  OBD Service Started');
            console.log('========================================');
            console.log(`  Local:   http://localhost:${PORT}`);
            console.log(`  API:     http://localhost:${PORT}/api/obd`);
            console.log(`  Health:  http://localhost:${PORT}/api/health`);
            console.log('========================================\n');
        });
    } catch (error) {
        logger.error('[OBD] Failed to start:', error);
        process.exit(1);
    }
}

// 优雅关闭
process.on('SIGTERM', () => {
    logger.info('[OBD] Shutting down...');
    process.exit(0);
});

start();

module.exports = app;
