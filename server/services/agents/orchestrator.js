/**
 * Orchestrator - 智能路由与任务编排
 * 负责分析用户意图，将任务分发给最合适的 Agent 或 启动任务规划器
 */

const { AGENT_PROFILES, getAgentProfile } = require('./registry');
const { callLLM } = require('../reactAgent'); // 复用 LLM 调用能力
const { decomposeTask, executePlan } = require('./taskPlanner');
const { runReActLoop } = require('../reactAgent');

// 简单的意图分类 Prompt
const ROUTING_PROMPT = `
你是一个智能任务分发员。请分析用户的输入，将其分类为以下角色之一：

1. **DATA_ANALYST**: 涉及数据查询、SQL、统计、报表分析、趋势对比、图表生成。
   (关键词: 统计, 多少, 增长, 下降, 趋势, 报表, 分析数据, 占比)
   
2. **CONTENT_WRITER**: 涉及撰写长文、周报、邮件、通知、总结文档、润色文章。
   (关键词: 写周报, 起草邮件, 总结一下, 生成文档, 润色)
   
3. **SYSTEM_ENGINEER**: 涉及修复 Bug、查看报错、调试代码、创建新工具、系统维护。
   (关键词: 报错了, 修复 bug, 没反应, 帮我写个工具, 看看代码, 调试)

4. **COMPLEX_PLANNER**: 【新增】复杂任务，需要多个步骤或跨领域协作的任务。
   (关键词: 先...再..., 分析数据并写报告, 查一下项目进度并发邮件给老板, 综合分析)

5. **HR_SPECIALIST**: 涉及人事、考勤、招聘、员工档案、培训。
   (关键词: 考勤, 打卡, 请假, 入职, 员工档案, 招聘, 培训, 人力资源)

6. **FINANCE_ADVISOR**: 涉及财务、预算、报销、资产、费用。
   (关键词: 预算, 报销, 费用, 差旅费, 资产, 财务, 支出)

7. **PROJECT_MANAGER**: 涉及项目进度、任务管理、风险控制、里程碑。
   (关键词: 项目, 进度, 延期, 风险, 里程碑, 甘特图, 任务分配)

8. **PARTY_SPECIALIST**: 涉及党建、党员、党费、党务活动。
   (关键词: 党员, 党费, 支部, 书记, 党建, 活动, 组织生活)

9. **DAILY_ASSISTANT**: 涉及纯生活服务、天气查询、穿衣建议、个人生活提醒。
   (关键词: 天气, 下雨, 气温, 穿什么, 带伞, 生活建议)

10. **GENERALIST**: 通用办公任务，包括查看日程、工作安排、任务管理、项目查询、闲聊、简单问答。
   (关键词: 你好, 日程, 安排, 任务, 待办, 工作, 会议, 谁是, 怎么做)

用户输入: "{input}"

请仅输出角色代码 (DATA_ANALYST / CONTENT_WRITER / SYSTEM_ENGINEER / COMPLEX_PLANNER / HR_SPECIALIST / FINANCE_ADVISOR / PROJECT_MANAGER / PARTY_SPECIALIST / DAILY_ASSISTANT / GENERALIST)，不要包含任何其他文字。
`;

/**
 * 分析意图并选择 Agent
 * @param {string} userMessage 用户消息
 * @param {string} userId 用户ID (执行计划需要)
 * @param {Function} onStepCallback 回调函数
 */
async function routeRequest(userMessage, userId = null, onStepCallback = null) {
    try {
        // 1. [Optimization] 快速关键词路由 (Fast Keyword Routing)
        // 逻辑：如果输入包含特定关键词，直接路由到对应 Agent，跳过 LLM 分类
        const FAST_ROUTING_MAP = {
            // 问候与通用指令
            '你好': 'GENERALIST',
            '早上好': 'GENERALIST',
            '晚上好': 'GENERALIST',
            '谢谢': 'GENERALIST',
            '帮助': 'GENERALIST',
            '/clear': 'GENERALIST',
            '清除历史': 'GENERALIST',

            // 生活助理 (优先级最高，避免天气被误分类)
            '天气': 'DAILY_ASSISTANT',
            '下雨': 'DAILY_ASSISTANT',
            '气温': 'DAILY_ASSISTANT',
            '穿什么': 'DAILY_ASSISTANT',
            '带伞': 'DAILY_ASSISTANT',
            '温度': 'DAILY_ASSISTANT',

            // 数据分析 (关键业务)
            '统计': 'DATA_ANALYST',
            '趋势': 'DATA_ANALYST',
            '图表': 'DATA_ANALYST',
            '多少': 'DATA_ANALYST',
            '分析': 'DATA_ANALYST',
            '对比': 'DATA_ANALYST',
            '占比': 'DATA_ANALYST',
            '周报分析': 'DATA_ANALYST',

            // 内容创作
            '写周报': 'CONTENT_WRITER',
            '生成周报': 'CONTENT_WRITER',
            '起草': 'CONTENT_WRITER',
            '撰写': 'CONTENT_WRITER',
            '润色': 'CONTENT_WRITER',

            // 日程与通用
            '日程': 'GENERALIST',
            '安排': 'GENERALIST',
            '会议': 'GENERALIST',
            '待办': 'GENERALIST',
            '任务': 'GENERALIST',
            '提醒': 'GENERALIST',

            // 系统工程
            '代码': 'SYSTEM_ENGINEER',
            '报错': 'SYSTEM_ENGINEER',
            '修复': 'SYSTEM_ENGINEER',
            'bug': 'SYSTEM_ENGINEER',
            '调试': 'SYSTEM_ENGINEER',

            // 人事
            '考勤': 'HR_SPECIALIST',
            '请假': 'HR_SPECIALIST',
            '入职': 'HR_SPECIALIST',
            '员工': 'HR_SPECIALIST',
            '招聘': 'HR_SPECIALIST',

            // 财务
            '报销': 'FINANCE_ADVISOR',
            '预算': 'FINANCE_ADVISOR',
            '费用': 'FINANCE_ADVISOR',
            '支出': 'FINANCE_ADVISOR',

            // 项目
            '项目': 'PROJECT_MANAGER',
            '进度': 'PROJECT_MANAGER',
            '里程碑': 'PROJECT_MANAGER',
            '延期': 'PROJECT_MANAGER',

            // 党建
            '党员': 'PARTY_SPECIALIST',
            '支部': 'PARTY_SPECIALIST',
            '党费': 'PARTY_SPECIALIST',
            '党建': 'PARTY_SPECIALIST'
        };

        // 优化：按关键词长度降序排序，优先匹配更精确的关键词
        const sortedKeywords = Object.keys(FAST_ROUTING_MAP).sort((a, b) => b.length - a.length);
        for (const keyword of sortedKeywords) {
            if (userMessage.includes(keyword)) {
                // [Optimization] Fast Track: 直接返回预定义回复协议
                // 格式: FAST_RESPONSE:ROLE:MESSAGE
                // 如果是简单寒暄，直接返回内容，不经过Agent
                if (['你好', '早上好', '谢谢', '帮助'].includes(keyword)) {
                    // 对于极简单的，我们让前端或 ai.js 能够识别并直接输出，或者路由给 DAILY_ASSISTANT 让他快速处理
                    // 但为了极致速度，我们引入 FAST_RESPONSE 协议
                    const fastRole = FAST_ROUTING_MAP[keyword];
                    console.log(`🧭 [Orchestrator] Fast Routed (Greeting) by "${keyword}" to ${fastRole}`);
                    return `FAST_RESPONSE:${fastRole}:👋 您好！我是您的智能办公助手。有什么我可以帮您的吗？`;
                }

                if (userMessage === '/clear' || userMessage === '清除历史') {
                    return `FAST_RESPONSE:GENERALIST:🧹 对话历史已清除。`;
                }

                const fastRole = FAST_ROUTING_MAP[keyword];
                console.log(`🧭 [Orchestrator] Fast Routed by keyword "${keyword}" to: ${fastRole}`);
                return fastRole;
            }
        }

        // 2. 正常流程：构造 Prompt
        const prompt = ROUTING_PROMPT.replace('{input}', userMessage);

        // 调用 LLM (非流式)
        const response = await callLLM([
            { role: 'user', content: prompt }
        ], {
            temperature: 0.1, // 分类需要确定性
            maxTokens: 10
        });

        const role = response.trim().toUpperCase();
        console.log(`🧭 [Orchestrator] Routed to: ${role}`);

        // 如果是复杂任务，启动规划器
        if (role === 'COMPLEX_PLANNER' && userId) {
            console.log('🚀 [Orchestrator] Initiating Task Planner...');

            // 1. 拆解任务
            const planResult = await decomposeTask(userMessage);

            if (planResult && planResult.plan) {
                if (onStepCallback) {
                    onStepCallback({
                        type: 'thought',
                        step: 0,
                        thought: `识别为复杂任务，已生成执行计划：\n${planResult.plan.map(s => `- ${s.id}: ${s.args_description}`).join('\n')}`
                    });
                }

                // 2. 执行计划
                const finalResults = await executePlan(
                    planResult.plan,
                    {},
                    // Validator / Executor callback
                    async (subTaskPrompt) => {
                        if (onStepCallback) {
                            onStepCallback({
                                type: 'thought',
                                step: 0,
                                thought: `正在执行子任务: ${subTaskPrompt.substring(0, 50)}...`
                            });
                        }
                        const result = await runReActLoop(userId, subTaskPrompt, [], { maxSteps: 3 }, getAgentProfile('GENERALIST'));
                        // Note: runReActStream usually takes res object, but here we might need a modified version or just use runReActLoop
                        // The original code used runReActLoop. Let's stick to runReActLoop BUT existing code imported runReActLoop in line 9?
                        // Actually, line 83 in original code call runReActLoop.
                        // Wait, I need to check line 83 of original file.
                        // I will use runReActLoop as in original code.
                        return result.answer;
                    },
                    // onProgress callback (NEW)
                    (event) => {
                        if (onStepCallback) {
                            // 将 planner 事件转换为前端能识别的通用事件格式，或者扩展 onStepCallback 支持自定义 type
                            // 在 ai.js 中，onStepCallback 大概是 (data) => res.write(...)
                            // 所以我们可以直接传 type: 'plan_update'
                            onStepCallback({
                                type: 'plan_update',
                                ...event
                            });
                        }
                    }
                );

                // 3. 汇总结果
                let summary = "### 任务执行报告\n\n";
                for (const [stepId, res] of Object.entries(finalResults)) {
                    summary += `#### ${stepId} 结果\n${res}\n\n`;
                }

                if (onStepCallback) {
                    onStepCallback({
                        type: 'planner_finished',
                        summary: summary
                    });
                }

                return 'GENERALIST'; // 回退到通用助手输出最后的总结
            }
        }

        // 验证返回的角色是否有效
        if (AGENT_PROFILES[role]) {
            return role;
        }

        console.warn(`[Orchestrator] Unknown role "${role}", defaulting to GENERALIST`);
        return 'GENERALIST';

    } catch (error) {
        console.error('[Orchestrator] Routing failed:', error);
        return 'GENERALIST'; // 降级处理
    }
}

module.exports = {
    routeRequest
};
