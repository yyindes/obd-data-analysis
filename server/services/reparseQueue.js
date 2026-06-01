/**
 * 文档重解析队列服务
 * 使用 Bull 队列异步处理批量文档重解析
 */

const Queue = require('bull');
const { query, queryOne, run } = require('../db');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { parseDocument, extractTitle, evaluateParseQuality } = require('./documentParser');

// Redis 连接配置
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

// 解析器版本号
const CURRENT_PARSE_VERSION = 2;

// 创建队列
let reparseQueue = null;

/**
 * 初始化队列
 */
function initQueue() {
    if (reparseQueue) return reparseQueue;

    try {
        reparseQueue = new Queue('document-reparse', REDIS_URL, {
            defaultJobOptions: {
                attempts: 3,           // 重试3次
                backoff: {
                    type: 'exponential',
                    delay: 1000        // 初始延迟1秒
                },
                removeOnComplete: 100, // 保留最近100个完成任务
                removeOnFail: 50       // 保留最近50个失败任务
            }
        });
        console.log('📋 [Queue] 文档重解析队列连接成功');
    } catch (e) {
        console.error('❌ [Queue] 队列连接失败:', e.message);
    }
    return reparseQueue;
}

/**
 * 注册工作处理器 (仅在需要处理任务的服务中调用，如 admin)
 */
function registerWorker(concurrency = 1) {
    const queue = initQueue();
    if (!queue || queue._workerRegistered) return queue;

    console.log(`👷 [Queue] 正在注册文档解析工作处理器 (并发: ${concurrency})...`);

    // 处理任务
    queue.process('reparse', concurrency, async (job) => {
        const { docId, force } = job.data;
        return await processReparse(docId, force, job);
    });

    // 事件监听
    queue.on('completed', (job, result) => {
        console.log(`✅ [Queue] 文档 ${job.data.docId} 重解析完成: ${result.title || 'N/A'}`);
    });

    queue.on('failed', (job, err) => {
        console.error(`❌ [Queue] 文档 ${job.data.docId} 重解析失败: ${err.message}`);
    });

    queue.on('progress', (job, progress) => {
        console.log(`📊 [Queue] 文档 ${job.data.docId} 进度: ${progress}%`);
    });

    queue._workerRegistered = true;
    return queue;
}

/**
 * 执行单个文档重解析
 */
async function processReparse(docId, force = false, job = null) {
    const updateProgress = (p) => job?.progress(p);

    updateProgress(10);

    // 获取文档信息
    const doc = await queryOne(
        'SELECT id, title, file_path, file_name, file_size, file_hash, parse_version FROM documents WHERE id = $1',
        [docId]
    );

    if (!doc) {
        throw new Error('文档不存在');
    }

    if (!doc.file_path) {
        throw new Error('文档无关联文件');
    }

    const filePath = path.join(__dirname, '../uploads', doc.file_path);

    if (!fs.existsSync(filePath)) {
        throw new Error('源文件丢失');
    }

    updateProgress(20);

    // 计算文件哈希
    const fileBuffer = fs.readFileSync(filePath);
    const currentHash = crypto.createHash('md5').update(fileBuffer).digest('hex');

    // 检查缓存
    if (!force && doc.file_hash === currentHash && doc.parse_version === CURRENT_PARSE_VERSION) {
        return { cached: true, message: '文件未变更' };
    }

    updateProgress(30);

    // 解析文档
    const { parseDocument, evaluateParseQuality, extractTitle } = require('./documentParser');
    const result = await parseDocument(filePath, doc.file_name);

    if (!result.success) {
        throw new Error(`解析失败: ${result.error}`);
    }

    updateProgress(60);

    // 评估质量
    const fileExt = doc.file_name ? path.extname(doc.file_name).toLowerCase() : '.pdf';
    const quality = evaluateParseQuality(result.content, doc.file_size || 0, {
        pages: result.pages || 1,
        isImagePDF: result.isImagePDF || false,
        fileType: fileExt
    });

    updateProgress(80);

    // 提取标题
    const fileTitle = doc.file_name ? doc.file_name.replace(/\.[^/.]+$/, '') : doc.title;
    const newTitle = extractTitle(result.content, fileTitle);

    // 更新数据库
    const originalContent = result.originalContent || result.content;
    const processingInfo = JSON.stringify(result.processingInfo || {});

    // [FIX] 清理旧的洞察和实体，避免唯一约束冲突
    await run('DELETE FROM document_insights WHERE doc_id = $1', [docId]);
    await run('DELETE FROM document_entities WHERE doc_id = $1', [docId]);

    await run(`
        UPDATE documents 
        SET content = $1, original_content = $2, title = $3, parse_quality = $4, processing_info = $5, 
            file_hash = $6, parse_version = $7, parse_cached_at = NOW(), updated_at = NOW()
        WHERE id = $8
    `, [result.content, originalContent, newTitle, quality.score, processingInfo, currentHash, CURRENT_PARSE_VERSION, docId]);

    // P2: 保存提取的实体
    if (result.entities && result.entities.length > 0) {
        // 先清理旧实体
        await run('DELETE FROM document_entities WHERE doc_id = $1', [docId]);
        const { v4: uuidv4 } = require('uuid');
        for (const ent of result.entities) {
            await run(`
                INSERT INTO document_entities (id, doc_id, entity_name, entity_type, context, created_at)
                VALUES ($1, $2, $3, $4, $5, NOW())
            `, [uuidv4(), docId, ent.name, ent.type, ent.context]);
        }
    }

    updateProgress(90);

    // 触发重新索引
    try {
        const { indexSingleDocument } = require('./rag'); // 使用统一的 RAG 接口
        await indexSingleDocument(docId);
    } catch (e) {
        console.warn(`[Queue] 索引失败: ${e.message}`);
    }

    updateProgress(100);

    return {
        success: true,
        title: newTitle,
        qualityScore: quality.score,
        contentLength: result.content.length
    };
}

/**
 * 添加单个文档到队列
 */
async function addToQueue(docId, options = {}) {
    const queue = initQueue();
    if (!queue) {
        throw new Error('队列未初始化');
    }

    return await queue.add('reparse', {
        docId,
        force: options.force || false
    }, {
        priority: options.priority || 10
    });
}

/**
 * 批量添加文档到队列
 */
async function addBatchToQueue(docIds, options = {}) {
    const queue = initQueue();
    if (!queue) {
        throw new Error('队列未初始化');
    }

    const jobs = docIds.map((docId, index) => ({
        name: 'reparse',
        data: {
            docId,
            force: options.force || false
        },
        opts: {
            priority: options.priority || 10,
            delay: index * 500 // 错开500ms防止并发过高
        }
    }));

    return await queue.addBulk(jobs);
}

/**
 * 获取队列状态
 */
async function getQueueStatus() {
    const queue = initQueue();
    if (!queue) {
        return { error: '队列未初始化' };
    }

    const [waiting, active, completed, failed, delayed] = await Promise.all([
        queue.getWaitingCount(),
        queue.getActiveCount(),
        queue.getCompletedCount(),
        queue.getFailedCount(),
        queue.getDelayedCount()
    ]);

    return {
        waiting,
        active,
        completed,
        failed,
        delayed,
        total: waiting + active + delayed
    };
}

/**
 * 清空队列
 */
async function clearQueue() {
    const queue = initQueue();
    if (!queue) return;

    await queue.empty();
    await queue.clean(0, 'completed');
    await queue.clean(0, 'failed');
}

module.exports = {
    initQueue,
    registerWorker,
    addToQueue,
    addBatchToQueue,
    getQueueStatus,
    clearQueue,
    CURRENT_PARSE_VERSION
};
