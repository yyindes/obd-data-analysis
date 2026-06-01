/**
 * BullMQ 异步任务队列服务
 * 用于处理长时间运行的任务：文档索引、报告生成、AI分析等
 */

let Queue, Worker, QueueEvents;
let bullmqAvailable = false;

try {
  const bullmq = require('bullmq');
  Queue = bullmq.Queue;
  Worker = bullmq.Worker;
  QueueEvents = bullmq.QueueEvents;
  bullmqAvailable = true;
  console.log('✅ BullMQ 模块加载成功');
} catch (e) {
  console.log('⚠️ BullMQ 不可用，任务将同步执行');
}

const REDIS_HOST = process.env.REDIS_HOST || 'localhost';
const REDIS_PORT = parseInt(process.env.REDIS_PORT) || 6379;

// Redis连接配置
const connection = {
  host: REDIS_HOST,
  port: REDIS_PORT,
  maxRetriesPerRequest: null
};

// 任务队列定义
const queues = {};
const workers = {};

// 任务状态存储（用于SSE推送）
const taskStatus = new Map();

/**
 * 初始化任务队列
 */
async function initQueues() {
  if (!bullmqAvailable) {
    console.log('⚠️ 跳过任务队列初始化 (BullMQ 不可用)');
    return false;
  }

  try {
    // 1. 文档索引队列
    queues.documentIndex = new Queue('document-index', { connection });

    // 2. AI分析队列
    queues.aiAnalysis = new Queue('ai-analysis', { connection });

    // 3. 报告生成队列
    queues.reportGeneration = new Queue('report-generation', { connection });

    // 4. OBD 清洗任务队列
    queues.obdCleaning = new Queue('obd-cleaning', { connection });

    console.log('✅ BullMQ任务队列初始化成功');
    return true;
  } catch (error) {
    console.error('❌ BullMQ初始化失败:', error.message);
    return false;
  }
}

/**
 * 初始化Worker处理器
 */
async function initWorkers() {
  if (!bullmqAvailable) {
    return false;
  }

  try {
    // 文档索引Worker
    workers.documentIndex = new Worker('document-index', async (job) => {
      const { docId, title } = job.data;
      console.log(`[Worker] 开始索引文档: ${title}`);

      try {
        const rag = require('./rag');
        const result = await rag.indexSingleDocument(docId);

        updateTaskStatus(job.id, {
          status: 'completed',
          result: result,
          completedAt: new Date().toISOString()
        });

        return result;
      } catch (error) {
        updateTaskStatus(job.id, {
          status: 'failed',
          error: error.message,
          failedAt: new Date().toISOString()
        });
        throw error;
      }
    }, { connection, concurrency: 2 });

    // AI分析Worker
    workers.aiAnalysis = new Worker('ai-analysis', async (job) => {
      const { query, userId, context } = job.data;
      console.log(`[Worker] AI分析任务: ${query.substring(0, 50)}...`);

      updateTaskStatus(job.id, {
        status: 'processing',
        progress: 0,
        startedAt: new Date().toISOString()
      });

      // TODO: 实现AI分析逻辑
      return { success: true, message: '分析完成' };
    }, { connection, concurrency: 1 });

    // 报告生成Worker
    workers.reportGeneration = new Worker('report-generation', async (job) => {
      const { reportType, params, userId } = job.data;
      console.log(`[Worker] 生成报告: ${reportType}`);

      updateTaskStatus(job.id, {
        status: 'processing',
        progress: 0
      });

      return { success: true, reportType };
    }, { connection, concurrency: 1 });

    // OBD 清洗 Worker (并行度设为 8，每个 OBD 副本跑 8 个并发，16副本即 128 并发)
    workers.obdCleaning = new Worker('obd-cleaning', async (job) => {
      const { vin, force } = job.data;
      // console.log(`[Worker] 开始清洗车辆数据: ${vin}`);

      try {
        const cleanerAgent = require('./cleanerAgent');
        const result = await cleanerAgent.processVehicle(vin);
        return { success: true, vin, result };
      } catch (error) {
        console.error(`[Worker] 车辆 ${vin} 清洗失败:`, error.message);
        throw error;
      }
    }, { connection, concurrency: 8 });

    // 设置Worker事件监听
    Object.entries(workers).forEach(([name, worker]) => {
      worker.on('completed', (job) => {
        // console.log(`[${name}] 任务完成: ${job.id}`);
      });

      worker.on('failed', (job, err) => {
        console.error(`[${name}] 任务失败: ${job?.id}`, err.message);
      });

      worker.on('progress', (job, progress) => {
        updateTaskStatus(job.id, { progress });
      });
    });

    console.log('✅ BullMQ Workers初始化成功');
    return true;
  } catch (error) {
    console.error('❌ Workers初始化失败:', error.message);
    return false;
  }
}

/**
 * 更新任务状态
 */
function updateTaskStatus(jobId, update) {
  const current = taskStatus.get(jobId) || {};
  taskStatus.set(jobId, { ...current, ...update, updatedAt: new Date().toISOString() });
}

/**
 * 获取任务状态
 */
function getTaskStatus(jobId) {
  return taskStatus.get(jobId);
}

/**
 * 添加文档索引任务
 */
async function addDocumentIndexJob(docId, title) {
  if (!queues.documentIndex) {
    const rag = require('./rag');
    return rag.indexSingleDocument(docId);
  }

  const job = await queues.documentIndex.add('index', { docId, title }, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 1000 },
    removeOnComplete: { count: 100 },
    removeOnFail: { count: 50 }
  });

  updateTaskStatus(job.id, {
    type: 'document-index',
    docId,
    title,
    status: 'pending',
    createdAt: new Date().toISOString()
  });

  return { jobId: job.id, status: 'queued' };
}

/**
 * 添加AI分析任务
 */
async function addAIAnalysisJob(query, userId, context = {}) {
  if (!queues.aiAnalysis) {
    return { success: false, message: '队列未初始化' };
  }

  const job = await queues.aiAnalysis.add('analyze', { query, userId, context }, {
    attempts: 2,
    backoff: { type: 'fixed', delay: 2000 },
    removeOnComplete: { count: 50 }
  });

  updateTaskStatus(job.id, {
    type: 'ai-analysis',
    query: query.substring(0, 100),
    status: 'pending',
    createdAt: new Date().toISOString()
  });

  return { jobId: job.id, status: 'queued' };
}

/**
 * 添加报告生成任务
 */
async function addReportGenerationJob(reportType, params, userId) {
  if (!queues.reportGeneration) {
    return { success: false, message: '队列未初始化' };
  }

  const job = await queues.reportGeneration.add('generate', { reportType, params, userId }, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: { count: 30 }
  });

  updateTaskStatus(job.id, {
    type: 'report-generation',
    reportType,
    status: 'pending',
    createdAt: new Date().toISOString()
  });

  return { jobId: job.id, status: 'queued' };
}

/**
 * 添加 OBD 清洗任务
 */
async function addOBDCleaningJob(vin, force = false) {
  if (!queues.obdCleaning) {
    const cleanerAgent = require('./cleanerAgent');
    return cleanerAgent.processVehicle(vin);
  }

  const job = await queues.obdCleaning.add('clean', { vin, force }, {
    jobId: `obd:${vin}`,
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: { count: 500 },
    removeOnFail: { count: 100 }
  });

  return { jobId: job.id, status: 'queued' };
}

/**
 * 获取队列统计信息
 */
async function getQueueStats() {
  const stats = {};

  for (const [name, queue] of Object.entries(queues)) {
    if (queue) {
      const [waiting, active, completed, failed] = await Promise.all([
        queue.getWaitingCount(),
        queue.getActiveCount(),
        queue.getCompletedCount(),
        queue.getFailedCount()
      ]);

      stats[name] = { waiting, active, completed, failed };
    }
  }

  return stats;
}

/**
 * 清理已完成的任务
 */
async function cleanCompletedJobs(queueName, grace = 3600000) {
  const queue = queues[queueName];
  if (!queue) return 0;

  await queue.clean(grace, 1000, 'completed');
  return true;
}

/**
 * 关闭所有队列和Worker
 */
async function shutdown() {
  console.log('正在关闭BullMQ...');

  for (const worker of Object.values(workers)) {
    if (worker) await worker.close();
  }

  for (const queue of Object.values(queues)) {
    if (queue) await queue.close();
  }

  console.log('BullMQ已关闭');
}

module.exports = {
  initQueues,
  initWorkers,
  addDocumentIndexJob,
  addAIAnalysisJob,
  addReportGenerationJob,
  addOBDCleaningJob,
  getTaskStatus,
  getQueueStats,
  cleanCompletedJobs,
  shutdown,
  queues,
  workers
};
