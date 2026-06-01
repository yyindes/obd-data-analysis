// 加载环境变量（从根目录 .env）
const path = require('path');
require('dotenv').config({
  path: path.join(__dirname, '..', '.env.obd'),
  override: true
});
require('dotenv').config({
  path: path.join(__dirname, '..', '.env')
});

// ============================================
// 全局进程异常处理 - 防止未捕获的异常导致进程退出
// ============================================
process.on('uncaughtException', (err) => {
  console.error('❌ [Uncaught Exception]:', err.message);
  console.error(err.stack);
  // 记录错误但不退出进程，允许服务继续运行
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ [Unhandled Rejection] at:', promise);
  console.error('Reason:', reason);
  // 同样不退出进程
});

// 优雅关闭处理
process.on('SIGTERM', () => {
  console.log('🛑 Received SIGTERM, shutting down gracefully...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('🛑 Received SIGINT, shutting down gracefully...');
  process.exit(0);
});

const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const cors = require('cors');
const fs = require('fs');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const { initDatabase, run, queryOne } = require('./db');
const { initRedis } = require('./db/redis');
const { initVectorDB, indexSingleDocument } = require('./services/rag');
const { initQueues, initWorkers } = require('./services/queue');
const { initCache } = require('./services/cache');
const { parseDocument, extractTitle, getSupportedTypes, evaluateParseQuality } = require('./services/documentParser');
const { initQueue } = require('./services/reparseQueue');
const { authenticateToken } = require('./middleware/auth');
// Init Event Listeners
require('./services/listeners/workflowListener');
require('./services/listeners/notificationListener');

const SERVICE_NAME = process.env.SERVICE_NAME || 'admin'; // 'website', 'obd', 'admin'
console.log(`🚀 [System] Starting Service: ${SERVICE_NAME.toUpperCase()}`);

// 初始化后台解析队列
initQueue();
if (SERVICE_NAME === 'admin' || SERVICE_NAME === 'all') {
  const { registerWorker } = require('./services/reparseQueue');
  registerWorker(2); // 并发度限制为2

  // [Phase 3] Register Enhancement Queue Worker
  // Low priority background tasks (Summary, Q&A Gen)
  const enhancementQueue = require('./services/enhancementQueue');
  enhancementQueue.registerWorker(1); // Strict concurrency=1
}
const { generalLimiter, authLimiter, aiLimiter } = require('./middleware/security');
const errorHandler = require('./middleware/errorHandler');

// 纭�繚涓婁紶鐩�綍瀛樺湪
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// 閰嶇疆 multer 瀧樺偍
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// 鏂囨。涓婁紶閰嶇疆锛堟敮鎸佸�绉嶆枃妗ｆ牸寮忥級
const docStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `doc_${uuidv4()}${ext}`);
  }
});
const docUpload = multer({
  storage: docStorage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB (管理员可在系统配置中设置更小的限制)
  fileFilter: (req, file, cb) => {
    const allowedExts = [
      // 文档类
      '.pdf', '.docx', '.doc', '.xlsx', '.xls', '.pptx', '.ppt',
      // 文本类
      '.txt', '.md', '.csv', '.rtf',
      // 图片类 (OCR识别)
      '.jpg', '.jpeg', '.png', '.gif', '.bmp', '.tiff', '.tif', '.webp'
    ];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedExts.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file type. Supported: ${allowedExts.join(', ')}`));
    }
  }
});

// 瀵煎叆璺�敱
const authRoutes = require('./routes/auth');
const categoriesRoutes = require('./routes/categories');
const documentsRoutes = require('./routes/documents');
const organizationRoutes = require('./routes/organization');
const workflowRoutes = require('./routes/workflow');
const tasksRoutes = require('./routes/tasks');
const announcementsRoutes = require('./routes/announcements');
const schedulesRoutes = require('./routes/schedules');
const dashboardRoutes = require('./routes/dashboard');
const equipmentRoutes = require('./routes/equipment');
const emailRoutes = require('./routes/email');
const projectsRoutes = require('./routes/projects');
const aiRoutes = require('./routes/ai');
const hrRoutes = require('./routes/hr');
const partyRoutes = require('./routes/party');
const obdRoutes = require('./routes/obd'); // [NEW] OBD Routes
const financeRoutes = require('./routes/finance');
const adminRoutes = require('./routes/admin');
const settingsRoutes = require('./routes/settings');
const collaborationRoutes = require('./routes/collaboration');

const recruitmentRoutes = require('./routes/recruitment');
const notificationsRoutes = require('./routes/notifications');
const { startWatcher } = require('./services/watcherAgent'); // 引入主动感知 Agent
const { startOBDWatcher } = require('./services/obdWatcher'); // [NEW] OBD Watcher
const collaborationAgent = require('./services/collaborationAgent'); // [PHASE 3] Collaboration Agent

const { requestMiddleware, createLogger } = require('./services/logger'); // 日志服务

const app = express();
const PORT = process.env.PORT || 3001;
const appLogger = createLogger('Server');

// Enable trust proxy for Nginx/Load Balancer support
app.set('trust proxy', 1);
app.use(requestMiddleware());

// 性能优化 (响应压缩)
app.use(compression());

// 全局基础限流
app.use(generalLimiter);
app.use(cors({
  origin: true,  // Allow all origins
  credentials: true,
  exposedHeaders: ['x-new-token'] // [NEW] Allow frontend to read renewal token
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Cookie Parser (Required for signed cookies / Captcha)
const cookieParser = require('cookie-parser');
app.use(cookieParser(process.env.COOKIE_SECRET || 'obd-dev-cookie-secret-change-me'));

// 闈欐€佹枃浠舵湇鍔?- 涓婁紶鐨勫浘鐗?
app.use('/uploads', express.static(uploadDir));

// 静态文件服务 - 供前端生产环境构建产物使用
const publicPath = path.join(__dirname, 'public');
app.use(express.static(publicPath));

// API 路由挂载 (基于微服务角色)
const mountRoutes = () => {
  // Service: WEBSITE
  // [Monolith] Admin also serves website now
  if (SERVICE_NAME === 'website' || SERVICE_NAME === 'admin' || SERVICE_NAME === 'all') {
    console.log('📦 [Module] Mounting Website Routes...');
    const websiteRoutes = require('./routes/website');
    app.use('/api/website', websiteRoutes);

    // Website standalone mode also needs auth for CMS management
    if (SERVICE_NAME === 'website') {
      console.log('📦 [Module] Mounting Auth Routes for Website CMS...');
      app.use('/api/auth', authLimiter, authRoutes);
    }
  }

  // Service: OBD
  if (SERVICE_NAME === 'obd' || SERVICE_NAME === 'all') {
    console.log('📦 [Module] Mounting OBD Routes...');
    if (SERVICE_NAME === 'obd') {
      app.use('/api/auth', authLimiter, authRoutes);
      app.use('/api/settings', settingsRoutes);
      app.use('/api/organization', organizationRoutes);
    }
    app.use('/api/obd', obdRoutes);
  }

  // Service: ADMIN (Core)
  if (SERVICE_NAME === 'admin' || SERVICE_NAME === 'all') {
    console.log('📦 [Module] Mounting Admin/Core Routes...');
    app.use('/api/auth', authLimiter, authRoutes);
    app.use('/api/categories', categoriesRoutes);
    app.use('/api/documents', documentsRoutes);
    app.use('/api/organization', organizationRoutes);
    app.use('/api/workflow', workflowRoutes);
    // Workflow Attachments
    const workflowAttachmentsRoutes = require('./routes/workflow/attachments');
    app.use('/api/workflow', workflowAttachmentsRoutes); // Mounts on /api/workflow/:id/attachments etc.

    app.use('/api/tasks', tasksRoutes);
    app.use('/api/announcements', announcementsRoutes);
    app.use('/api/schedules', schedulesRoutes);
    app.use('/api/dashboard', dashboardRoutes);
    app.use('/api/equipment', equipmentRoutes);
    app.use('/api/email', emailRoutes);
    app.use('/api/projects', projectsRoutes);
    app.use('/api/collaboration', collaborationRoutes);

    app.use('/api/ai', aiLimiter, aiRoutes);
    app.use('/api/hr', hrRoutes);
    app.use('/api/party', partyRoutes);
    app.use('/api/finance', financeRoutes);
    app.use('/api/admin', adminRoutes);
    app.use('/api/settings', settingsRoutes);
    app.use('/api/recruitment', recruitmentRoutes);
    app.use('/api/notifications', notificationsRoutes);

    // [NEW] 企业微信网关路由 (WeCom Gateway)
    const wecomRoutes = require('./routes/wecom');
    app.use('/api/wecom', wecomRoutes);
    console.log('📦 [Module] Mounted WeCom Gateway Routes');

    // [New] Agent Data Interface (Secure API for Moltbot)
    const agentApiRoutes = require('./routes/agentApi');
    app.use('/api/agent/v1', agentApiRoutes);
    console.log('📦 [Module] Mounted Agent Data API');

    // Note: upload-batch 由下方 inline handler 处理 (line ~563)
  }
};
mountRoutes();

// [Phase 3] Initialize Task-Workflow Integration Templates
if (SERVICE_NAME === 'admin' || SERVICE_NAME === 'all') {
  const { initTaskWorkflowTemplates } = require('./services/initTaskWorkflowTemplates');
  initTaskWorkflowTemplates().catch(e => console.error('[Init] Task Workflow Templates error:', e));

  // [Phase 4] Recurring Task Scheduler is now initialized inside startServer()
}


// 状态检查及其它

// [P3] Prometheus 指标收集
const metrics = {
  httpRequestsTotal: 0,
  httpRequestDuration: [],
  activeConnections: 0,
  lastHealthCheck: null
};

// 请求计数中间件
app.use((req, res, next) => {
  metrics.httpRequestsTotal++;
  metrics.activeConnections++;
  const start = Date.now();
  res.on('finish', () => {
    metrics.activeConnections--;
    metrics.httpRequestDuration.push(Date.now() - start);
    // 保留最近 1000 个请求的延迟数据
    if (metrics.httpRequestDuration.length > 1000) {
      metrics.httpRequestDuration.shift();
    }
  });
  next();
});

// [P2] 基础健康检查端点 (快速)
app.get('/api/health', async (req, res) => {
  const healthInfo = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    service: SERVICE_NAME,
    version: process.env.npm_package_version || '1.0.0'
  };

  try {
    const pool = require('./db').getPool();
    if (pool) {
      await pool.query('SELECT 1');
      healthInfo.database = 'ok';
    }
  } catch (e) {
    healthInfo.database = 'error';
    healthInfo.status = 'degraded';
  }

  const statusCode = healthInfo.status === 'healthy' ? 200 : 503;
  metrics.lastHealthCheck = new Date().toISOString();
  res.status(statusCode).json(healthInfo);
});

// [P2] 深度健康检查端点 (详细)
app.get('/api/health/deep', async (req, res) => {
  const healthInfo = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    service: SERVICE_NAME,
    memoryUsage: process.memoryUsage(),
    version: process.env.npm_package_version || '1.0.0',
    services: {
      database: 'unknown',
      cache: 'unknown',
      vectorDB: 'skipped',
      clickhouse: 'skipped',
      ollama: 'skipped'
    }
  };

  // 检查 PostgreSQL
  try {
    const pool = require('./db').getPool();
    if (pool) {
      const result = await pool.query('SELECT NOW() as time, current_database() as db');
      healthInfo.services.database = { status: 'healthy', db: result.rows[0]?.db };
    }
  } catch (e) {
    healthInfo.services.database = { status: 'unhealthy', error: e.message };
    healthInfo.status = 'degraded';
  }

  // 检查 Redis
  try {
    const cache = require('./services/cache');
    if (cache && cache.isConnected) {
      healthInfo.services.cache = { status: 'healthy' };
    } else {
      healthInfo.services.cache = { status: 'disconnected' };
    }
  } catch (e) {
    healthInfo.services.cache = { status: 'unavailable', error: e.message };
  }

  // 检查 ClickHouse (仅 OBD 服务)
  if (SERVICE_NAME === 'obd' || SERVICE_NAME === 'all') {
    try {
      const clickhouseService = require('./services/clickhouse');
      const isAlive = await clickhouseService.ping();
      healthInfo.services.clickhouse = { status: isAlive ? 'healthy' : 'unhealthy' };
    } catch (e) {
      healthInfo.services.clickhouse = { status: 'error', error: e.message };
      healthInfo.status = 'degraded';
    }
  }

  // 检查 VectorDB 和 Ollama (仅 Admin 服务)
  if (SERVICE_NAME === 'admin' || SERVICE_NAME === 'all') {
    try {
      const rag = require('./services/rag');
      healthInfo.services.vectorDB = { status: rag.isInitialized ? 'healthy' : 'not_initialized' };
    } catch (e) {
      healthInfo.services.vectorDB = { status: 'unavailable', error: e.message };
    }

    // 检查 Ollama
    try {
      const ollamaHost = process.env.OLLAMA_HOST || 'http://ollama:11434';
      const response = await fetch(`${ollamaHost}/api/tags`, { signal: AbortSignal.timeout(3000) });
      if (response.ok) {
        const data = await response.json();
        healthInfo.services.ollama = { status: 'healthy', models: data.models?.length || 0 };
      } else {
        healthInfo.services.ollama = { status: 'unhealthy', code: response.status };
      }
    } catch (e) {
      healthInfo.services.ollama = { status: 'unreachable', error: e.message };
    }
  }

  const statusCode = healthInfo.status === 'healthy' ? 200 : 503;
  res.status(statusCode).json(healthInfo);
});

// [P3] Prometheus 指标端点
app.get('/api/metrics', (req, res) => {
  const avgDuration = metrics.httpRequestDuration.length > 0
    ? metrics.httpRequestDuration.reduce((a, b) => a + b, 0) / metrics.httpRequestDuration.length
    : 0;

  const mem = process.memoryUsage();
  const prometheusFormat = `
# HELP http_requests_total Total HTTP requests
# TYPE http_requests_total counter
http_requests_total{service="${SERVICE_NAME}"} ${metrics.httpRequestsTotal}

# HELP http_request_duration_avg_ms Average HTTP request duration in milliseconds
# TYPE http_request_duration_avg_ms gauge
http_request_duration_avg_ms{service="${SERVICE_NAME}"} ${avgDuration.toFixed(2)}

# HELP http_active_connections Current active HTTP connections
# TYPE http_active_connections gauge
http_active_connections{service="${SERVICE_NAME}"} ${metrics.activeConnections}

# HELP nodejs_heap_used_bytes Node.js heap used in bytes
# TYPE nodejs_heap_used_bytes gauge
nodejs_heap_used_bytes{service="${SERVICE_NAME}"} ${mem.heapUsed}

# HELP nodejs_heap_total_bytes Node.js total heap in bytes
# TYPE nodejs_heap_total_bytes gauge
nodejs_heap_total_bytes{service="${SERVICE_NAME}"} ${mem.heapTotal}

# HELP nodejs_external_bytes Node.js external memory in bytes
# TYPE nodejs_external_bytes gauge
nodejs_external_bytes{service="${SERVICE_NAME}"} ${mem.external}

# HELP nodejs_rss_bytes Node.js resident set size in bytes
# TYPE nodejs_rss_bytes gauge
nodejs_rss_bytes{service="${SERVICE_NAME}"} ${mem.rss}

# HELP process_uptime_seconds Process uptime in seconds
# TYPE process_uptime_seconds gauge
process_uptime_seconds{service="${SERVICE_NAME}"} ${process.uptime().toFixed(0)}
`.trim();

  res.set('Content-Type', 'text/plain; charset=utf-8');
  res.send(prometheusFormat);
});

// 鏂囦欢涓婁紶鎺ュ彛
app.post('/api/upload', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Please select a file' });
  }
  res.json({
    url: `/uploads/${req.file.filename}`,
    filename: req.file.filename,
    originalname: req.file.originalname,
    size: req.file.size
  });
});

// 抓取远程图片并保存到本地
app.post('/api/upload/fetch-url', async (req, res) => {
  const { url } = req.body;
  if (!url) {
    return res.status(400).json({ error: 'URL is required' });
  }

  try {
    const fetch = require('node-fetch'); // 使用已安装的 node-fetch
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch image: ${response.statusText}`);
    }

    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.startsWith('image/')) {
      return res.status(400).json({ error: 'URL is not an image' });
    }

    // 确定扩展名
    let ext = '.jpg'; // 默认
    if (contentType.includes('png')) ext = '.png';
    else if (contentType.includes('gif')) ext = '.gif';
    else if (contentType.includes('webp')) ext = '.webp';
    else if (contentType.includes('svg')) ext = '.svg';
    else if (contentType.includes('jpeg')) ext = '.jpg';

    const filename = `${uuidv4()}${ext}`;
    const filePath = path.join(uploadDir, filename);
    const fileStream = fs.createWriteStream(filePath);

    await new Promise((resolve, reject) => {
      response.body.pipe(fileStream);
      response.body.on('error', reject);
      fileStream.on('finish', resolve);
    });

    res.json({
      url: `/uploads/${filename}`,
      filename: filename,
      size: fileStream.bytesWritten // Approximate
    });
  } catch (error) {
    console.error('Fetch remote image error:', error);
    res.status(500).json({ error: 'Failed to fetch remote image' });
  }
});

// 澶氭枃浠朵笂浼?
app.post('/api/upload/multiple', upload.array('files', 5), (req, res) => {
  if (!req.files?.length) {
    return res.status(400).json({ error: 'Please select files' });
  }
  const files = req.files.map(f => ({
    url: `/uploads/${f.filename}`,
    filename: f.filename,
    originalname: f.originalname,
    size: f.size
  }));
  res.json({ files });
});

// 鏂囨。涓婁紶骞惰В鏋愶紙鏀寔PDF/Word/Excel绛夛級
app.post('/api/documents/upload', authenticateToken, docUpload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please select a file' });
    }

    const filePath = path.join(uploadDir, req.file.filename);

    // 1. 解析文档
    const result = await parseDocument(filePath, req.file.originalname);

    if (!result.success) {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      return res.status(400).json({ error: result.error });
    }

    // 2. 准备元数据
    const originalName = req.file.originalname;
    const fileExt = path.extname(originalName).toLowerCase();
    const fileTitle = path.basename(originalName, fileExt);
    const title = extractTitle(result.content, fileTitle);
    const docId = uuidv4();

    // 3. 评估质量
    const quality = evaluateParseQuality(result.content, req.file.size, {
      pages: result.pages || 1,
      isImagePDF: result.isImagePDF || false,
      fileType: fileExt
    });

    // 4. 保存到数据库 (P0优化：双写内容)
    const originalContent = result.originalContent || result.content;
    const processingInfo = JSON.stringify(result.processingInfo || {});
    const categoryId = req.body.category_id || null;

    await run(`
      INSERT INTO documents (id, title, content, original_content, author_id, category_id, file_path, file_name, file_type, file_size, parse_quality, processing_info, is_published, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 1, NOW(), NOW())
    `, [docId, title, result.content, originalContent, req.user.id, categoryId, req.file.filename, originalName, fileExt, req.file.size, quality.score, processingInfo]);

    console.log(`Document created and saved: ${title} [Quality: ${quality.score}]`);

    // P2: 保存提取的实体
    if (result.entities && result.entities.length > 0) {
      for (const ent of result.entities) {
        await run(`
          INSERT INTO document_entities (id, doc_id, entity_name, entity_type, context, created_at)
          VALUES ($1, $2, $3, $4, $5, NOW())
        `, [uuidv4(), docId, ent.name, ent.type, ent.context]);
      }
      console.log(`✅ 已保存 ${result.entities.length} 个实体关联`);
    }

    // 5. 异步触发索引
    indexSingleDocument(docId).catch(e => console.log(`Index failed: ${e.message}`));

    res.json({
      success: true,
      id: docId,
      title: title,
      content: result.content,
      filename: req.file.originalname,
      size: req.file.size,
      pages: result.pages,
      quality: quality
    });
  } catch (error) {
    console.error('Document upload error:', error);
    // 出错时尝试清理文件
    if (req.file && req.file.filename) {
      const cleanPath = path.join(uploadDir, req.file.filename);
      if (fs.existsSync(cleanPath)) fs.unlinkSync(cleanPath);
    }
    res.status(500).json({ error: 'Document upload failed: ' + error.message });
  }
});

// Batch document upload


// Decode filename (handle encoding issues)
function decodeFileName(filename) {
  try {
    return Buffer.from(filename, 'latin1').toString('utf8');
  } catch (e) {
    return filename;
  }
}

app.post('/api/documents/upload-batch', authenticateToken, docUpload.array('files', 100), async (req, res) => {
  try {
    if (!req.files?.length) {
      return res.status(400).json({ error: 'Please select files' });
    }

    console.log(`Batch upload: received ${req.files.length} files`);

    const categoryId = req.body.category_id || null;
    const { addBatchToQueue } = require('./services/reparseQueue');
    const docIds = [];

    // 1. 快速创建文档占位记录 (Skeleton Records)
    for (const file of req.files) {
      const docId = uuidv4();
      const originalName = decodeFileName(file.originalname);
      global.decodeFileName = decodeFileName; // Ensure accessibility if needed
      const fileExt = path.extname(originalName).toLowerCase();
      const fileTitle = path.basename(originalName, path.extname(originalName));

      await run(`
        INSERT INTO documents (
          id, title, content, original_content, author_id, category_id, 
          file_name, file_path, file_type, file_size, 
          is_published, parse_quality, parse_version, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 1, 0, 0, NOW(), NOW())
      `, [docId, fileTitle, '', '', req.user.id, categoryId, originalName, file.filename, fileExt, file.size]);

      docIds.push(docId);
    }

    // 2. 扔进后台队列“子智能体”去异步解析
    console.log(`📡 [Queue] Adding ${docIds.length} docs to background reparse queue...`);
    await addBatchToQueue(docIds);

    const results = docIds.map((id, index) => ({
      success: true,
      id,
      filename: decodeFileName(req.files[index].originalname)
    }));

    res.json({
      success: true,
      message: `已成功接收 ${docIds.length} 个文件，子智能体正在后台努力解析中，请稍后在列表中查看。`,
      queued: docIds.length,
      docIds,
      results,
      successCount: docIds.length,
      failCount: 0
    });
  } catch (error) {
    console.error('Batch upload error:', error);
    res.status(500).json({ error: error.message });
  }
});


// 鑾峰彇鏀寔鐨勬枃妗ｇ被鍨?
app.get('/api/documents/supported-types', (req, res) => {
  res.json({ types: getSupportedTypes() });
});

// 文档文件下载
app.get('/api/documents/:id/download', async (req, res) => {
  // Only Admin serves this? Or Website too? Website might need public docs.
  // For now let ALL serve it if they have DB access.
  try {
    const doc = await queryOne('SELECT file_path, file_name, file_type FROM documents WHERE id = $1', [req.params.id]);
    if (!doc || !doc.file_path) {
      return res.status(404).json({ error: 'File not found' });
    }

    const filePath = path.join(uploadDir, doc.file_path);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File has been deleted' });
    }

    // 璁剧疆涓嬭浇澶?
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(doc.file_name)}`);
    res.setHeader('Content-Type', 'application/octet-stream');

    const fileStream = fs.createReadStream(filePath);
    fileStream.pipe(res);
  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({ error: 'Download failed' });
  }
});

// 文档文件预览
app.get('/api/documents/:id/preview', async (req, res) => {
  try {
    console.log(`[Preview] Request for doc: ${req.params.id}`);
    const doc = await queryOne('SELECT file_path, file_name, file_type FROM documents WHERE id = $1', [req.params.id]);
    console.log(`[Preview] DB result:`, doc);

    if (!doc || !doc.file_path) {
      console.log(`[Preview] No file_path found`);
      return res.status(404).json({ error: 'File not found' });
    }

    const cleanPath = doc.file_path.trim();
    const filePath = path.join(uploadDir, cleanPath);
    console.log(`[Preview] File path: ${filePath}`);
    console.log(`[Preview] File exists: ${fs.existsSync(filePath)}`);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File has been deleted', path: cleanPath });
    }

    // 设置预览头
    const mimeTypes = {
      '.pdf': 'application/pdf',
      '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      '.txt': 'text/plain',
      '.md': 'text/markdown'
    };
    const contentType = mimeTypes[doc.file_type] || 'application/octet-stream';
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', 'inline');

    const fileStream = fs.createReadStream(filePath);
    fileStream.on('error', (err) => {
      console.error('[Preview] Stream error:', err);
      if (!res.headersSent) {
        res.status(500).json({ error: 'File read error', detail: err.message });
      }
    });
    fileStream.pipe(res);
  } catch (error) {
    console.error('[Preview] Error:', error);
    res.status(500).json({ error: 'Preview failed', detail: error.message });
  }
});


// SPA璺敱鍥為€€ - 蹇呴』鍦ㄦ墍鏈堿API璺敱涔嬪悗
// SPA路由回退
app.use((req, res, next) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
    return next();
  }
  res.sendFile(path.join(publicPath, 'index.html'));
});

// 全局错误处理中间件 (必须在所有路由之后)
app.use(errorHandler);

// 鍚姩鏈嶅姟鍣?
async function startServer() {
  try {
    // 初始化数据库
    await initDatabase();

    // [Safety] 启动时强制重置 Vision 容器状态，防止僵尸进程占用显存
    if (SERVICE_NAME === 'admin' || SERVICE_NAME === 'all') {
      const DockerManager = require('./services/dockerManager');
      await DockerManager.ensureCleanState();

      // [v5.2] 模型预热 (Boot Warmup) - 异步执行不阻塞启动
      const modelWarmup = require('./services/modelWarmup');
      modelWarmup.fullWarmup().catch(e =>
        console.warn('⚠️ [Boot Warmup] Deferred:', e.message)
      );
    }

    // 初始化 Redis (可选)
    initRedis();

    // 初始化 Redis cache
    await initCache();

    // === MICROSERVICE INIT ===

    if (SERVICE_NAME === 'admin' || SERVICE_NAME === 'all') {
      console.log('🔧 [Admin] Initializing Core Services...');
      // 鍒濆鍖栧悜閲忔暟鎹簱
      await initVectorDB();

      // Initialize task queues
      const queueReady = await initQueues();
      if (queueReady) {
        await initWorkers();
      }

      // 启动主动感知 Agent (Watcher)
      startWatcher();

      // [Phase 4] Start Recurring Task Scheduler (after DB init)
      try {
        const recurringTaskScheduler = require('./services/recurringTaskScheduler');
        recurringTaskScheduler.start();
      } catch (e) {
        console.error('[RecurringTaskScheduler] Failed to start:', e.message);
      }

      // [NEW] Moltbot Bridge - 连接 Moltbot AI 智能体网关
      // [Fusion] Initialize OpenClaw Bridge (Unified Brain)
      try {
        const openClawBridge = require('./services/openClawBridge');
        openClawBridge.connect().then(() => {
          console.log('🤖 [OpenClaw] Bridge connected to Gateway');
        }).catch(err => {
          console.warn('⚠️ [OpenClaw] Bridge connection deferred:', err.message);
        });
      } catch (e) {
        console.error('[OpenClaw] Failed to initialize bridge:', e.message);
      }
    }

    if (SERVICE_NAME === 'obd' || SERVICE_NAME === 'all') {
      console.log('🔧 [OBD] Initializing ClickHouse & Watchers...');
      // 初始化 Clickhouse Schema
      const clickhouseService = require('./services/clickhouse');
      await clickhouseService.initSchema().catch(e => console.error('ClickHouse init failed:', e.message));

      // 启动 OBD 自动清洗智体
      startOBDWatcher();
    }

    if (SERVICE_NAME === 'website' || SERVICE_NAME === 'admin' || SERVICE_NAME === 'all') {
      console.log('🔧 [Website] Ready to serve content.');
    }

    app.listen(PORT, '0.0.0.0', () => {
      const os = require('os');
      const interfaces = os.networkInterfaces();
      const addresses = [];
      for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
          if (iface.family === 'IPv4' && !iface.internal) {
            addresses.push(iface.address);
          }
        }
      }
      console.log(`
========================================
  OBD System Started
========================================
  Local:   http://localhost:${PORT}
  Network: ${addresses.map(addr => `http://${addr}:${PORT}`).join('\n           ')}
  API: http://localhost:${PORT}/api
  RAG: Enabled
========================================
      `);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}




startServer();
// Restarting on port 3001
