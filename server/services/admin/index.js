/**
 * Admin Service - 办公管理独立服务
 * 端口: 3003
 * 功能: 用户认证、任务管理、文档管理、AI 助手等
 * 
 * 启动: node server/services/admin/index.js
 * 或者: pm2 start ecosystem.config.js --only admin-srv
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
const { initVectorDB } = require('../../services/rag');
const { initQueues, initWorkers } = require('../../services/queue');
const { initCache } = require('../../services/cache');
const { authenticateToken } = require('../../middleware/auth');
const { generalLimiter, authLimiter, aiLimiter } = require('../../middleware/security');
const errorHandler = require('../../middleware/errorHandler');
const { logger } = require('../../services/logger');

const app = express();
const PORT = process.env.ADMIN_PORT || 3003;

// ============================================
// 中间件
// ============================================
app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
}));
app.use(compression());
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(generalLimiter);

// 请求日志
app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
        const duration = Date.now() - start;
        logger.info(`[Admin] ${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`);
    });
    next();
});

// ============================================
// 路由
// ============================================

// 健康检查
app.get('/api/health', (req, res) => {
    res.json({
        service: 'admin',
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

// 认证路由
const authRoutes = require('../../routes/auth');
app.use('/api/auth', authLimiter, authRoutes);

// 仪表盘路由
const dashboardRoutes = require('../../routes/dashboard');
app.use('/api/dashboard', authenticateToken, dashboardRoutes);

// 任务管理路由
const taskRoutes = require('../../routes/tasks');
app.use('/api/tasks', authenticateToken, taskRoutes);

// 文档路由
const documentRoutes = require('../../routes/documents');
app.use('/api/documents', authenticateToken, documentRoutes);

// AI 路由
const aiRoutes = require('../../routes/ai');
app.use('/api/ai', aiLimiter, aiRoutes);

// 系统设置
const settingsRoutes = require('../../routes/settings');
app.use('/api/settings', settingsRoutes);

// 知识库路由
const knowledgeRoutes = require('../../routes/knowledge');
app.use('/api/knowledge', authenticateToken, knowledgeRoutes);

// 日程路由
const scheduleRoutes = require('../../routes/schedules');
app.use('/api/schedules', authenticateToken, scheduleRoutes);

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
        logger.info('[Admin] PostgreSQL connected');

        // 初始化 Redis
        await initRedis();
        logger.info('[Admin] Redis connected');

        // 初始化向量数据库
        await initVectorDB();
        logger.info('[Admin] VectorDB connected');

        // 初始化缓存
        await initCache();
        logger.info('[Admin] Cache initialized');

        // 初始化任务队列
        await initQueues();
        await initWorkers();
        logger.info('[Admin] Task queues initialized');

        // 启动服务器
        app.listen(PORT, () => {
            console.log('\n========================================');
            console.log('  Admin Service Started');
            console.log('========================================');
            console.log(`  Local:   http://localhost:${PORT}`);
            console.log(`  API:     http://localhost:${PORT}/api`);
            console.log(`  Health:  http://localhost:${PORT}/api/health`);
            console.log('========================================\n');
        });
    } catch (error) {
        logger.error('[Admin] Failed to start:', error);
        process.exit(1);
    }
}

// 优雅关闭
process.on('SIGTERM', () => {
    logger.info('[Admin] Shutting down...');
    process.exit(0);
});

start();

module.exports = app;
