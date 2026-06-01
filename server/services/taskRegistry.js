/**
 * 任务注册中心 (Task Registry)
 * 职责：追踪全系统后台智能体的运行状态、进度与队列
 * 作用：为前端 "系统状态" 面板提供数据支撑，实现“运营闭环”
 */

const { v4: uuidv4 } = require('uuid');

// 内存中存储活跃任务 (重启后清空，长期历史应存库)
const activeTasks = new Map();

/**
 * 注册新任务
 * @param {string} type - 任务类型 (e.g., 'link_discovery', 'doc_parsing')
 * @param {string} sourceId - 关联资源ID (e.g., doc_id)
 * @param {string} description - 任务描述
 * @returns {string} taskId
 */
const registerTask = (type, sourceId, description) => {
    const taskId = uuidv4();
    const task = {
        id: taskId,
        type,
        sourceId,
        description,
        status: 'running', // running, completed, failed
        progress: 0,
        startTime: Date.now(),
        updatedTime: Date.now(),
        logs: []
    };
    activeTasks.set(taskId, task);
    console.log(`[TaskRegistry] 新任务启动: [${type}] ${description}`);
    return taskId;
};

/**
 * 更新任务进度
 * @param {string} taskId 
 * @param {number} progress 0-100
 * @param {string} status optional
 */
const updateTask = (taskId, progress, status = null, log = null) => {
    const task = activeTasks.get(taskId);
    if (!task) return;

    task.progress = progress;
    task.updatedTime = Date.now();
    if (status) task.status = status;
    if (log) task.logs.push(`[${new Date().toISOString()}] ${log}`);

    // 如果完成或失败，保留一段时间后清理 (或者前端轮询到后清理)
    // 这里为了演示简单，不做自动清理，仅标记状态
};

/**
 * 完成任务
 */
const completeTask = (taskId, result = null) => {
    updateTask(taskId, 100, 'completed', 'Task finished successfully.');
    const task = activeTasks.get(taskId);
    if (task) task.result = result;
};

/**
 * 任务失败
 */
const failTask = (taskId, error) => {
    updateTask(taskId, 0, 'failed', `Error: ${error}`);
    const task = activeTasks.get(taskId);
    if (task) task.error = error;
};

/**
 * 获取所有任务快照
 */
const getTasks = () => {
    // 按时间倒序
    return Array.from(activeTasks.values()).sort((a, b) => b.startTime - a.startTime);
};

/**
 * 清理陈旧任务 (比如已完成超过1小时的)
 */
const cleanup = () => {
    const now = Date.now();
    for (const [id, task] of activeTasks) {
        if (['completed', 'failed'].includes(task.status)) {
            if (now - task.updatedTime > 3600 * 1000) {
                activeTasks.delete(id);
            }
        }
    }
};

// 定期清理
setInterval(cleanup, 5 * 60 * 1000);

module.exports = {
    registerTask,
    updateTask,
    completeTask,
    failTask,
    getTasks
};
