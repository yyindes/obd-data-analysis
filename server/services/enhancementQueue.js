/**
 * 文档增强队列服务
 * 负责异步执行耗时的 RAG 增强任务（假设性问题生成、全文摘要等）
 * 优先级低于重解析队列，避免阻塞核心业务
 */

const Queue = require('bull');
const path = require('path');

// Redis 连接配置
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

// 创建队列
let enhancementQueue = null;

// RAG 实现引用（延迟加载）
let ragImpl = null;

/**
 * 初始化队列
 */
function initQueue() {
    if (enhancementQueue) return enhancementQueue;

    try {
        enhancementQueue = new Queue('document-enhancement', REDIS_URL, {
            defaultJobOptions: {
                attempts: 3,           // 重试3次
                backoff: {
                    type: 'exponential',
                    delay: 2000        // 初始延迟2秒
                },
                removeOnComplete: 200, // 保留更多历史记录
                removeOnFail: 100
            }
        });
        console.log('📋 [Queue] 文档增强队列连接成功');
    } catch (e) {
        console.error('❌ [Queue] 增强队列连接失败:', e.message);
    }
    return enhancementQueue;
}

/**
 * 注册工作处理器
 * @param {number} concurrency - 并发数 (建议为 1，以免与 Ollama 争抢显存)
 */
function registerWorker(concurrency = 1) {
    const queue = initQueue();
    if (!queue || queue._workerRegistered) return queue;

    console.log(`👷 [Queue] 正在注册文档增强工作处理器 (并发: ${concurrency})...`);

    // 加载 RAG 实现
    try {
        ragImpl = require('./rag-pgvector');
    } catch (e) {
        console.error('❌ [Queue] 无法加载 rag-pgvector:', e.message);
    }

    // 处理任务
    queue.process('enhance', concurrency, async (job) => {
        const { docId, title } = job.data;
        return await processEnhancement(docId, title, job);
    });

    // 事件监听（精简日志）
    queue.on('completed', (job, result) => {
        // console.log(`✅ [Queue] 文档 ${job.data.docId} 增强完成`);
    });

    queue.on('failed', (job, err) => {
        console.error(`❌ [Queue] 文档 ${job.data.docId} 增强失败: ${err.message}`);
    });

    queue._workerRegistered = true;
    return queue;
}

/**
 * 执行文档增强
 */
async function processEnhancement(docId, title, job) {
    if (!ragImpl) {
        throw new Error('RAG Service not available');
    }

    job.progress(10);
    console.log(`✨ [Async] 开始增强文档: ${title} (${docId})`);

    // 调用 RAG 服务的增强逻辑
    // 该函数需要 rag-pgvector.js 导出
    const result = await ragImpl.enhanceDocument(docId, (progress) => {
        job.progress(progress);
    });

    job.progress(100);
    return result;
}

/**
 * 添加文档到增强队列
 */
async function addToQueue(docId, title, options = {}) {
    const queue = initQueue();
    if (!queue) return;

    // 默认低优先级 (priority 20, 数字越大优先级越低? Bull中数字越小优先级越高)
    // Bull: 1 is highest priority.
    // 我们希望比 reparse (default 10) 低，所以设为 20。
    return await queue.add('enhance', {
        docId,
        title
    }, {
        priority: options.priority || 20,
        delay: 2000 // 延迟2秒，让主事务先完成并释放资源
    });
}

module.exports = {
    initQueue,
    registerWorker,
    addToQueue
};
