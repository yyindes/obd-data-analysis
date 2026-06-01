/**
 * Task Planner - DAG 任务规划器 (Parallel Execution)
 * 负责将复杂的用户请求拆解为有依赖关系的任务图 (DAG)
 * 支持并行执行无依赖关系的任务
 */

const { callLLM } = require('../reactAgent');

const PLANNER_System_PROMPT = `
你是一个高级任务规划专家。你的目标是将用户的复杂请求拆解为一系列可执行的子任务。

## 任务定义格式
每个子任务必须包含：
- id: 唯一标识符 (例如: step1, step2)
- tool: 建议使用的工具名称 (参考工具列表)
- description: 任务描述
- dependencies: 依赖的前置任务ID列表

## 可用工具概览
- search_documents: 搜索知识库
- get_latest_report: 获取周报
- get_my_tasks: 获取任务列表
- create_task: 创建任务
- send_email: 发送邮件
- analyze_report_trends: 分析趋势

## 输出格式
请直接输出 JSON 格式的计划，不要包含 Markdown 标记。格式如下：
{
  "thought": "你的思考过程...",
  "plan": [
    {
      "id": "step1",
      "tool": "search_documents",
      "args_description": "搜索关于...的信息",
      "dependencies": []
    },
    {
      "id": "step2",
      "tool": "send_email",
      "args_description": "将步骤1的结果发送给...",
      "dependencies": ["step1"]
    }
  ]
}
`;

/**
 * 拆解任务
 * @param {string} userRequest 用户请求
 */
async function decomposeTask(userRequest) {
    const messages = [
        { role: 'system', content: PLANNER_System_PROMPT },
        { role: 'user', content: userRequest }
    ];

    try {
        console.log('[Planner] Decomposing request:', userRequest);
        const response = await callLLM(messages, { temperature: 0.2, model: 'qwen2.5:14b' });

        const jsonStr = response.replace(/```json/g, '').replace(/```/g, '').trim();
        const result = JSON.parse(jsonStr);

        console.log('[Planner] Plan generated:', JSON.stringify(result.plan, null, 2));
        return result;
    } catch (error) {
        console.error('[Planner] Decomposition failed:', error);
        return null;
    }
}

/**
 * 拓扑排序并分层 - 将 DAG 分为可并行执行的层级
 * @param {Array} plan 任务列表
 * @returns {Array<Array>} 按层级分组的任务列表
 */
function topoSortWithLevels(plan) {
    const taskMap = new Map();
    const inDegree = new Map();
    const levels = [];

    // 初始化
    plan.forEach(task => {
        taskMap.set(task.id, task);
        inDegree.set(task.id, task.dependencies?.length || 0);
    });

    // BFS 分层
    let currentLevel = plan.filter(task => inDegree.get(task.id) === 0);

    while (currentLevel.length > 0) {
        levels.push(currentLevel);
        const nextLevel = [];

        currentLevel.forEach(task => {
            // 找到所有依赖于当前任务的后续任务
            plan.forEach(t => {
                if (t.dependencies?.includes(task.id)) {
                    inDegree.set(t.id, inDegree.get(t.id) - 1);
                    if (inDegree.get(t.id) === 0) {
                        nextLevel.push(t);
                    }
                }
            });
        });

        currentLevel = nextLevel;
    }

    console.log(`[Planner] DAG分层完成: ${levels.length} 层, 任务分布: ${levels.map(l => l.length).join('-')}`);
    return levels;
}

/**
 * 并行执行计划 - 同层任务并行执行，跨层顺序执行
 * @param {Array} plan 任务列表
 * @param {Object} context 上下文
 * @param {Function} executeToolCallback 工具执行回调
 * @param {Function} onProgress 进度回调
 */
async function executePlan(plan, context = {}, executeToolCallback, onProgress) {
    const results = {};
    const levels = topoSortWithLevels(plan);

    // 通知：计划开始
    if (onProgress) {
        onProgress({
            type: 'plan_start',
            plan,
            totalLevels: levels.length,
            parallelInfo: levels.map((l, i) => ({ level: i + 1, tasks: l.map(t => t.id) }))
        });
    }

    // 按层级执行
    for (let levelIndex = 0; levelIndex < levels.length; levelIndex++) {
        const level = levels[levelIndex];
        console.log(`[Planner] 执行第 ${levelIndex + 1}/${levels.length} 层, 并行任务数: ${level.length}`);

        // 通知：层级开始
        if (onProgress) {
            onProgress({
                type: 'level_start',
                levelIndex: levelIndex + 1,
                totalLevels: levels.length,
                parallelTasks: level.map(t => t.id)
            });
        }

        // 并行执行本层所有任务
        const levelPromises = level.map(async (step) => {
            console.log(`[Planner] [并行] 开始执行: ${step.id} (${step.tool})`);

            // 通知：步骤开始
            if (onProgress) {
                onProgress({
                    type: 'step_start',
                    stepId: step.id,
                    description: step.args_description,
                    tool: step.tool,
                    parallel: level.length > 1
                });
            }

            // 构造上下文信息 (前置任务的结果)
            let dependencyContext = '';
            if (step.dependencies && step.dependencies.length > 0) {
                dependencyContext = '前置任务结果:\n';
                step.dependencies.forEach(depId => {
                    dependencyContext += `任务 ${depId}: ${JSON.stringify(results[depId])}\n`;
                });
            }

            const subTaskPrompt = `
            当前子任务: ${step.args_description}
            建议工具: ${step.tool}
            
            ${dependencyContext}
            
            请完成此子任务。
            `;

            try {
                if (executeToolCallback) {
                    const stepResult = await executeToolCallback(subTaskPrompt);
                    results[step.id] = stepResult;

                    // 通知：步骤完成
                    if (onProgress) {
                        onProgress({
                            type: 'step_complete',
                            stepId: step.id,
                            description: step.args_description,
                            result: stepResult
                        });
                    }

                    return { id: step.id, success: true, result: stepResult };
                }
            } catch (error) {
                console.error(`[Planner] Step ${step.id} failed:`, error);
                // 通知：步骤失败
                if (onProgress) {
                    onProgress({ type: 'step_fail', stepId: step.id, error: error.message });
                }
                return { id: step.id, success: false, error: error.message };
            }
        });

        // 等待本层所有任务完成
        const levelResults = await Promise.all(levelPromises);

        // 检查是否有失败的任务
        const failedTasks = levelResults.filter(r => !r.success);
        if (failedTasks.length > 0) {
            console.error(`[Planner] 第 ${levelIndex + 1} 层有 ${failedTasks.length} 个任务失败`);
            // 可选：决定是否继续执行后续层级
        }

        // 通知：层级完成
        if (onProgress) {
            onProgress({
                type: 'level_complete',
                levelIndex: levelIndex + 1,
                totalLevels: levels.length,
                completedTasks: levelResults.filter(r => r.success).map(r => r.id),
                failedTasks: failedTasks.map(r => r.id)
            });
        }
    }

    // 通知：计划完成
    if (onProgress) {
        onProgress({ type: 'plan_complete', results });
    }

    return results;
}

/**
 * 获取计划的并行度统计
 */
function getPlanParallelismStats(plan) {
    const levels = topoSortWithLevels(plan);
    return {
        totalTasks: plan.length,
        totalLevels: levels.length,
        maxParallelism: Math.max(...levels.map(l => l.length)),
        avgParallelism: (plan.length / levels.length).toFixed(2),
        levelDistribution: levels.map((l, i) => ({ level: i + 1, taskCount: l.length }))
    };
}

module.exports = {
    decomposeTask,
    executePlan,
    topoSortWithLevels,
    getPlanParallelismStats
};

