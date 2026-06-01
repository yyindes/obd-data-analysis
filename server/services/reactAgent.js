/**
 * ReAct Agent - 思考-行动-观察循环执行器
 * 
 * 实现 ReAct (Reasoning + Acting) 模式：
 * 1. Thought: LLM 分析问题，决定下一步
 * 2. Action: 调用工具执行操作
 * 3. Observation: 观察工具返回结果
 * 4. 循环直到得出最终答案
 * 
 * 双模型策略：
 * - 快速推理模型 (7b): Thought 阶段快速判断工具选择
 * - 深度推理模型 (14b): 复杂分析和 Final Answer 生成
 */

const { v4: uuidv4 } = require('uuid');
const memoryService = require('./memoryService');
const modelRouter = require('./modelRouter');
const fetch = require('node-fetch');

// ===== AI模型配置 =====
// OLLAMA_HOST 环境变量优先，否则使用默认值
let OLLAMA_BASE_URL = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';
if (!OLLAMA_BASE_URL.startsWith('http')) {
    OLLAMA_BASE_URL = `http://${OLLAMA_BASE_URL}`;
}

/**
 * 判断任务复杂度，选择合适的模型 (使用 Model Router)
 */
function selectModelForTask(message, isThoughtPhase = false, historyLength = 0, agentProfile = null) {
    // [Optimization 4] 如果 Agent 有首选模型，则优先使用
    if (agentProfile && agentProfile.preferredModel) {
        const preferred = modelRouter.MODELS[agentProfile.preferredModel];
        if (preferred) {
            console.log(`[ReAct] Model Selection: ${preferred} (Agent preferred: ${agentProfile.preferredModel})`);
            return { model: preferred, strategy: 'agent_preferred', reason: `Agent requested ${agentProfile.preferredModel}` };
        }
    }

    const decision = modelRouter.classifyAndRoute(message, { isThoughtPhase, historyLength });
    console.log(`[ReAct] Model Selection: ${decision.model} (${decision.reason}) [Strategy: ${decision.strategy}]`);
    return decision;
}

// ReAct 系统提示词（动态生成，包含当前日期和记忆）
function getReActSystemPrompt(memories = [], summary = null) {
    const now = new Date();
    const dateStr = now.toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        weekday: 'long'
    });
    const timeStr = now.toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit'
    });

    let memorySection = '';
    if (memories && memories.length > 0) {
        memorySection = `\n## 💡 关于用户的记忆\n${memories.map(m => `- ${m.content}`).join('\n')}\n`;
    }

    let summarySection = '';
    if (summary) {
        summarySection = `\n## 📜 对话上下文摘要 (长期记忆)\n${summary}\n`;
    }

    const { generateToolDescription } = require('./toolSchemas');
    return `你是一个智能助手，使用 ReAct（推理+行动）框架来解决问题。

## 当前时间
今天是 ${dateStr}，现在是 ${timeStr}。
【重要】处理日期时请使用正确的年份（${now.getFullYear()}年），不要使用过去的年份！
${memorySection}
## 工作模式
对于每个问题，你需要：
1. **Thought**: 分析问题，思考需要哪些信息或操作
2. **Action**: 决定调用哪个工具（如果需要）
3. **Observation**: 观察工具返回的结果
4. **重复** 上述步骤直到能够给出最终答案

## 输出格式（严格遵循）

### 需要调用工具时：
\`\`\`
Thought: [你的思考过程]
Action: [工具名称]
Action Input: [JSON格式的参数]
\`\`\`

### 可以直接回答时：
\`\`\`
Thought: [你的思考过程]
Final Answer: [给用户的最终回答]
\`\`\`

## 重要规则
1. 每次只调用一个工具
2. Action Input 必须是有效的 JSON 对象
3. 如果工具返回空结果，考虑换一种搜索方式
4. 【搜索规则】调用搜索类工具时，必须进行"指代消解"。如果用户的问题包含"它"、"这个"或省略了主语，必须根据上下文补全。例如用户问"那2023年呢"，Action Input应该是 \`{ "keyword": "2023年机动车保有量" }\` 而不是 \`{ "keyword": "2023年" }\`。
5. 最多进行 5 轮推理，之后必须给出答案
5. **Final Answer 格式要求（非常重要！）**：
   - 【禁止】不要用反引号\`\`\`包裹 Final Answer 的内容
   - 【禁止】不要输出 "markdown" 这个词
   - 【必须】直接输出格式化的文本，每行一个段落
   - 【必须】标题用 ## 或 ### 开头，后面换行
   - 【必须】列表项用 - 开头，每项占一行
   - 使用 **加粗** 突出重点
   
   正确示例：
   Final Answer: ## 报告大纲
   
   ### 第一章 引言
   
   - 背景介绍
   - 研究目的
   
   ### 第二章 方法
   
   详细描述研究方法...
   
6. 工具执行失败时，反思原因并尝试修正
7. 涉及日期时间时，使用 ISO 8601 格式（如 ${now.getFullYear()}-12-18T15:00:00）

${generateToolDescription()}
`;
}

// 反思提示词
const REFLECTION_PROMPT = `上一步操作未能获得预期结果：
- 工具: {toolName}
- 输入: {actionInput}
- 结果: {result}
- 错误: {error}

请反思：
1. 参数是否正确？关键词是否太宽泛或太具体？
2. 是否应该先调用其他工具获取必要信息？
3. 如果确实没有相关数据，请直接告知用户

请继续推理，输出新的 Thought 和 Action（或 Final Answer）...`;

/**
 * 解析 LLM 输出，提取 Thought/Action/Final Answer
 */
function parseReActOutput(text) {
    const result = {
        thought: null,
        action: null,
        actionInput: null,
        finalAnswer: null,
        raw: text
    };

    // 提取 Thought
    const thoughtMatch = text.match(/Thought:\s*(.+?)(?=\n(?:Action|Final Answer):|$)/s);
    if (thoughtMatch) {
        result.thought = thoughtMatch[1].trim();
    }

    // 提取 Final Answer
    const finalMatch = text.match(/Final Answer:\s*(.+?)$/s);
    if (finalMatch) {
        result.finalAnswer = finalMatch[1].trim();
        return result;
    }

    // ========== 新增: 解析 JSON 代码块格式 ==========
    // LLM 可能输出: ```json\n{"action": "get_weather", "city": "成都"}\n```
    const jsonBlockMatch = text.match(/```(?:json)?\s*\n?\s*(\{[\s\S]*?\})\s*\n?```/);
    if (jsonBlockMatch) {
        try {
            const jsonObj = JSON.parse(jsonBlockMatch[1]);
            if (jsonObj.action) {
                result.action = jsonObj.action;
                // 提取除 action 之外的所有参数作为 actionInput
                const { action, ...params } = jsonObj;
                result.actionInput = Object.keys(params).length > 0 ? params : {};
                console.log('[ReAct] Parsed JSON action:', result.action, result.actionInput);
                return result;
            }
        } catch (e) {
            console.log('[ReAct] JSON block parse error:', e.message);
        }
    }

    // 备用: 直接在文本中查找 JSON 对象 {"action": "xxx"}
    const inlineJsonMatch = text.match(/\{\s*"action"\s*:\s*"([^"]+)"[^}]*\}/);
    if (inlineJsonMatch) {
        try {
            const jsonObj = JSON.parse(inlineJsonMatch[0]);
            result.action = jsonObj.action;
            const { action, ...params } = jsonObj;
            result.actionInput = Object.keys(params).length > 0 ? params : {};
            console.log('[ReAct] Parsed inline JSON action:', result.action, result.actionInput);
            return result;
        } catch (e) {
            // 至少提取出 action 名称
            result.action = inlineJsonMatch[1];
            result.actionInput = {};
        }
    }
    // ========== 新增结束 ==========

    // 提取 Action（原有格式: Action: get_weather）
    const actionMatch = text.match(/Action:\s*([a-z_]+)/i);
    if (actionMatch) {
        result.action = actionMatch[1].trim();
    }

    // 提取 Action Input
    const inputMatch = text.match(/Action Input:\s*(\{[\s\S]*?\})/);
    if (inputMatch) {
        try {
            result.actionInput = JSON.parse(inputMatch[1]);
        } catch (e) {
            // 尝试修复常见的 JSON 错误
            const fixedJson = inputMatch[1]
                .replace(/'/g, '"')
                .replace(/(\w+):/g, '"$1":');
            try {
                result.actionInput = JSON.parse(fixedJson);
            } catch (e2) {
                console.log('[ReAct] JSON 解析失败:', inputMatch[1]);
                result.actionInput = {};
            }
        }
    } else if (result.action) {
        // 如果有 Action 但没有 Input，使用空对象
        result.actionInput = {};
    }

    return result;
}

/**
 * 调用 LLM（支持动态模型选择）
 */
async function callLLM(messages, options = {}) {
    const {
        stream = false,
        temperature = 0.3,
        model = modelRouter.MODELS.FAST  // 默认使用快速模型
    } = options;

    console.log(`[ReAct] Calling model: ${model} at ${OLLAMA_BASE_URL}`);

    console.log(`[ReAct] Calling LLM (${model}) at ${OLLAMA_BASE_URL}/api/chat...`);
    try {
        const response = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model,
                messages,
                stream,
                options: {
                    temperature,
                    num_ctx: parseInt(process.env.OLLAMA_NUM_CTX) || 8192,
                    num_predict: 2048
                }
            })
        });

        if (!response.ok) {
            const errorBody = await response.text();
            console.error(`[ReAct] LLM API error: ${response.status} - ${errorBody}`);
            throw new Error(`LLM API error: ${response.status} - ${errorBody}`);
        }

        if (stream) {
            return response;
        }

        const data = await response.json();
        return data.message?.content || '';
    } catch (fetchError) {
        console.error(`[ReAct] Fetch failed at ${OLLAMA_BASE_URL}/api/chat:`, fetchError.message);
        throw fetchError;
    }
}

/**
 * 执行单个工具 (带 Human-in-the-Loop 检查)
 */
async function executeToolByName(toolName, params, userId, options = {}) {
    const { TOOLS, executeTool } = require('./aiTools');
    const { checkSensitivity, formatConfirmMessage, canAutoApprove } = require('./humanInTheLoop');

    // 检查工具是否存在
    if (!TOOLS[toolName]) {
        return {
            success: false,
            message: `工具 "${toolName}" 不存在`,
            data: null
        };
    }

    // Human-in-the-Loop: 检查是否为敏感操作
    const sensitivity = checkSensitivity(toolName);
    if (sensitivity && !canAutoApprove(toolName)) {
        const confirmInfo = formatConfirmMessage(toolName, params);

        // 如果未提供 approvalGranted 标志，返回待审批状态
        if (!options.approvalGranted) {
            console.log(`[ReAct] 🛡️ 敏感操作需要确认: ${toolName} (${sensitivity.riskLevel})`);
            return {
                success: false,
                pendingApproval: true,
                approvalInfo: confirmInfo,
                message: `此操作需要您的确认: ${sensitivity.reason}`,
                data: null
            };
        }

        console.log(`[ReAct] ✅ 用户已确认敏感操作: ${toolName}`);
    }

    try {
        const result = await executeTool(toolName, params, userId, null, options);
        return result;
    } catch (error) {
        return {
            success: false,
            message: `工具执行错误: ${error.message}`,
            data: null
        };
    }
}

/**
 * 判断结果是否为空
 */
function isEmptyResult(result) {
    if (!result) return true;
    if (!result.success) return true;

    // 如果有有效的 data，则不为空
    if (result.data !== null && result.data !== undefined) {
        if (Array.isArray(result.data) && result.data.length > 0) return false;
        if (typeof result.data === 'object' && Object.keys(result.data).length > 0) return false;
        if (typeof result.data === 'string' && result.data.length > 0) return false;
        if (typeof result.data === 'number') return false;
    }

    // 兼容某些直接返回 summary 或 message 的工具结果 (如 get_weather)
    if ((result.summary && result.summary.length > 5) || (result.message && result.message.length > 5)) {
        return false;
    }

    return true;
}

/**
 * 生成反思消息
 */
function generateReflection(toolName, actionInput, result) {
    return REFLECTION_PROMPT
        .replace('{toolName}', toolName)
        .replace('{actionInput}', JSON.stringify(actionInput))
        .replace('{result}', JSON.stringify(result.data || result.message))
        .replace('{error}', result.message || '无');
}

/**
 * ReAct 主循环
 * 
 * @param {string} userMessage - 用户消息
 * @param {Array} history - 对话历史
 * @param {string} userId - 用户ID
 * @param {Object} options - 配置选项
 * @returns {Object} { answer, steps, toolCalls }
 */
async function runReActLoop(userId, message, history = [], options = {}, agentProfile = null) {
    const {
        maxSteps = 5,
        onStep = null,  // 回调函数，用于流式输出
        enableReflection = true,
        conversationId = null // [Optimization 3]
    } = options;

    const steps = [];
    const toolCalls = [];

    // [Optimization 3] 加载对话摘要 (长期记忆)
    let conversationSummary = null;
    if (conversationId) {
        conversationSummary = await memoryService.getSummary(conversationId);

        // 如果历史记录过长，启动自动摘要触发
        if ((history || []).length > 20) {
            autoSummarize(conversationId, history).catch(err => console.error('[Memory] AutoSummarize Error:', err));
        }
    }

    // 1. 获取相关记忆 (Phase 2)
    let relevantMemories = [];
    try {
        const { searchMemories, getRecentMemories } = require('./memory');
        // 并行获取：语义相关记忆 + 最近的记忆
        const [semanticMemories, recentMemories] = await Promise.all([
            searchMemories(userId, message, 3), // 语义搜索前3条
            getRecentMemories(userId, 3)        // 最近3条
        ]);

        // 合并去重
        const memorySet = new Set();
        relevantMemories = [...semanticMemories, ...recentMemories].filter(m => {
            const duplicate = memorySet.has(m.content);
            memorySet.add(m.content);
            return !duplicate;
        });

        if (relevantMemories.length > 0) {
            console.log('🧠 [Agent] Loaded memories:', relevantMemories.map(m => m.content));
        }
    } catch (e) {
        console.warn('Failed to load memories:', e.message);
    }

    // [优化] Pre-flight RAG: 对知识类查询自动预检索，注入上下文
    let ragContext = null;
    try {
        const rag = require('./rag');
        const { shouldUseRAG } = require('./ragConfig');

        // 只对符合 RAG 触发条件的查询执行预检索
        if (shouldUseRAG(message)) {
            console.log(`[ReAct] 🔍 Pre-flight RAG: 检测到知识类查询，自动检索...`);
            const ragResult = await rag.getRelevantContext(message, 3, userId);
            if (ragResult && ragResult.context) {
                ragContext = {
                    context: ragResult.context.substring(0, 3000), // 限制长度
                    sources: ragResult.sources || []
                };
                console.log(`[ReAct] ✅ Pre-flight RAG: 命中 ${ragResult.sources?.length || 0} 篇文档`);
            }
        }
    } catch (e) {
        console.warn('[ReAct] Pre-flight RAG failed:', e.message);
    }

    // 2. 确定 System Prompt (Phase 3)
    // 2. 确定 System Prompt (Phase 3)
    let systemPrompt;
    if (agentProfile && agentProfile.systemPrompt) {
        // 如果是特定 Agent，使用其自定义 Prompt（注入 memory）
        const promptGen = agentProfile.systemPrompt;
        systemPrompt = typeof promptGen === 'function' ? promptGen(relevantMemories) : promptGen;

        // 如果返回 null，回退到默认
        if (!systemPrompt) systemPrompt = getReActSystemPrompt(relevantMemories, conversationSummary);
    } else {
        systemPrompt = getReActSystemPrompt(relevantMemories, conversationSummary);
    }

    // [FIX] Always prepend Date/Time context if not present (Robust Fix for Date Hallucinations)
    // This ensures that even custom agent prompts get the current date injected
    const now = new Date();
    const dateHeader = `Current Date: ${now.toLocaleDateString('zh-CN')} ${now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}\n`;

    // Ensure the prompt knows "Today"
    if (systemPrompt && !systemPrompt.includes('Current Date') && !systemPrompt.includes('今天是')) {
        systemPrompt = dateHeader + systemPrompt;
    }

    // [优化] 注入 Pre-flight RAG 上下文
    if (ragContext && ragContext.context) {
        const sourceList = ragContext.sources.map(s => `「${s.title}」`).join('、');
        const ragSection = `
## 📚 知识库参考资料
以下是与用户问题相关的知识库内容，请优先参考：

${ragContext.context}

---
来源文档: ${sourceList || '知识库'}
请在回答中适当引用来源。
`;
        systemPrompt += ragSection;
        console.log(`[ReAct] 📚 已注入 ${ragContext.context.length} 字符 RAG 上下文`);
    }

    // 3. 确定可用工具集 (Phase 3)
    // Lazy load to avoid circular dependency
    const { TOOLS } = require('./aiTools');
    const { TOOL_SCHEMAS } = require('./toolSchemas');
    const { getFilteredToolSchemas } = require('./toolRetrieval');

    let allowedTools = TOOLS;
    let allowedSchemas = TOOL_SCHEMAS;

    if (agentProfile && agentProfile.tools) {
        // 过滤工具
        const toolNames = new Set(agentProfile.tools);
        allowedTools = {};
        Object.keys(TOOLS).forEach(k => {
            if (toolNames.has(k)) allowedTools[k] = TOOLS[k];
        });
        allowedSchemas = TOOL_SCHEMAS.filter(t => toolNames.has(t.name));
    }

    // Tool Retrieval Enhancement: 如果工具数量超过阈值，使用语义检索选择最相关的工具
    const TOOL_RETRIEVAL_THRESHOLD = 15;
    if (allowedSchemas.length > TOOL_RETRIEVAL_THRESHOLD && options.enableToolRetrieval !== false) {
        try {
            console.log(`[ReAct] 🔍 Tool retrieval: ${allowedSchemas.length} tools -> filtering by relevance`);
            const filteredSchemas = await getFilteredToolSchemas(message, allowedSchemas, 12);
            if (filteredSchemas.length > 0) {
                allowedSchemas = filteredSchemas;
                console.log(`[ReAct] ✅ Tool retrieval selected ${allowedSchemas.length} relevant tools`);
            }
        } catch (error) {
            console.warn('[ReAct] Tool retrieval failed, using all tools:', error.message);
        }
    }

    // 将工具 Schema 注入 Prompt
    const toolDesc = allowedSchemas.map(t => {
        return `${t.name}: ${t.description}\n参数: ${JSON.stringify(t.parameters)}`;
    }).join('\n\n');

    // 4. 构建最终 System Prompt (Critical Fix)
    // 确保所有 Agent (无论自定义与否) 都包含 ReAct 格式指令和工具描述

    // 提取 ReAct 核心指令
    const REACT_INSTRUCTIONS = `
## 工作模式
对于每个问题，你需要：
1. **Thought**: 分析问题，思考需要哪些信息或操作
2. **Action**: 决定调用哪个工具（如果需要）
3. **Observation**: 观察工具返回的结果
4. **重复** 上述步骤直到能够给出最终答案

## 输出格式（严格遵循）

### 需要调用工具时：
\`\`\`
Thought: [你的思考过程]
Action: [工具名称]
Action Input: [JSON格式的参数]
\`\`\`

### 可以直接回答时：
\`\`\`
Thought: [你的思考过程]
Final Answer: [给用户的最终回答]
\`\`\`

## 重要规则
1. 每次只调用一个工具
2. Action Input 必须是有效的 JSON 对象
3. 【搜索规则】调用搜索类工具时，必须进行"指代消解"。
4. 最多进行 5 轮推理，之后必须给出答案
5. **Final Answer 格式要求**：只输出内容，不要用反引号包裹。
6. 工具执行失败时，反思原因并尝试修正。
`;

    // 如果是自定义 Prompt，必须追加指令和工具
    if (agentProfile && agentProfile.systemPrompt) {
        // 只有当 Prompt 中确实没有包含指令时才追加 (避免重复)
        if (!systemPrompt.includes('Action: [工具名称]')) {
            systemPrompt += `\n\n${REACT_INSTRUCTIONS}`;
        }
        if (!systemPrompt.includes(allowedSchemas[0].name)) {
            systemPrompt += `\n\n## 可用工具\n${toolDesc}`;
        }
    } else {
        // 默认 Prompt 已经包含了，但为了安全，我们可以重建
        // getReActSystemPrompt 已经包含了一切，但也依赖 generatedToolDescription
        // 这里的逻辑稍微冗余，但暂且保持现状，因为 getReActSystemPrompt 是用于纯默认情况
    }

    // 构建初始消息
    const messages = [
        { role: 'system', content: systemPrompt },
        ...history.slice(-6).map(msg => ({
            role: msg.role,
            content: msg.content
        })),
        { role: 'user', content: message }
    ];

    let reflectionCount = 0;
    const maxReflections = 2;

    for (let step = 0; step < maxSteps; step++) {
        console.log(`\n[ReAct] ========== Step ${step + 1}/${maxSteps} ==========`);

        // 选择模型：Thought        // 步骤开始：选择模型
        const decision = selectModelForTask(message, true, (history || []).length + steps.length, agentProfile);
        console.log(`[ReAct] Model selection: ${decision.model} (${decision.reason})`);

        // 1. 调用 LLM 获取思考和行动
        let llmResponse;
        try {
            llmResponse = await callLLM(messages, {
                temperature: 0.3,
                model: decision.model
            });
        } catch (error) {
            console.error('[ReAct] LLM 调用失败 - 详细信息:', {
                message: error.message,
                stack: error.stack,
                model: decision.model,
                url: `${OLLAMA_BASE_URL}/api/chat`
            });
            return {
                answer: '抱歉，AI 服务暂时不可用，请稍后重试。',
                steps,
                toolCalls,
                error: error.message
            };
        }

        console.log('[ReAct] LLM Response:', llmResponse.substring(0, 300) + '...');

        // 2. 解析输出
        const parsed = parseReActOutput(llmResponse);
        steps.push({
            step: step + 1,
            thought: parsed.thought,
            action: parsed.action,
            actionInput: parsed.actionInput,
            finalAnswer: parsed.finalAnswer
        });

        // 通知回调
        if (onStep) {
            onStep({
                type: 'thought',
                step: step + 1,
                thought: parsed.thought,
                action: parsed.action
            });
        }

        // 3. 如果是 Final Answer，结束循环
        if (parsed.finalAnswer) {
            console.log('[ReAct] Got Final Answer');
            return {
                answer: parsed.finalAnswer,
                steps,
                toolCalls
            };
        }

        // 4. 如果没有 Action，尝试让 LLM 继续
        if (!parsed.action) {
            console.log('[ReAct] No Action detected, asking LLM to continue...');
            messages.push({
                role: 'assistant',
                content: llmResponse
            });
            messages.push({
                role: 'user',
                content: '请继续输出你的 Action 或 Final Answer。'
            });
            continue;
        }

        // 5. 执行工具
        console.log(`[ReAct] Executing tool: ${parsed.action}`, parsed.actionInput);
        const toolResult = await executeToolByName(parsed.action, parsed.actionInput || {}, userId, { onStep });

        // Human-in-the-Loop: 如果需要用户确认，暂停并返回
        if (toolResult.pendingApproval) {
            console.log(`[ReAct] ⏸️ 等待用户确认: ${parsed.action}`);

            // 通知前端需要用户确认
            if (onStep) {
                onStep({
                    type: 'pending_approval',
                    step: step + 1,
                    tool: parsed.action,
                    input: parsed.actionInput,
                    approvalInfo: toolResult.approvalInfo
                });
            }

            // 返回待审批状态，让前端处理
            return {
                answer: null,
                steps,
                toolCalls,
                pendingApproval: {
                    tool: parsed.action,
                    input: parsed.actionInput,
                    approvalInfo: toolResult.approvalInfo,
                    resumeContext: {
                        messages,
                        step,
                        agentProfile,
                        userId
                    }
                }
            };
        }

        toolCalls.push({
            tool: parsed.action,
            input: parsed.actionInput,
            result: toolResult,
            step: step + 1
        });

        // 通知回调
        if (onStep) {
            onStep({
                type: 'observation',
                step: step + 1,
                tool: parsed.action,
                result: toolResult
            });
        }

        // 6. 反思机制：结果为空或失败时
        // 注意：某些查询类工具的空结果是有效答案（如"今天没有日程"），不应触发反思
        const NO_REFLECTION_TOOLS = [
            'get_today_schedules', 'get_my_tasks', 'get_announcements',
            'get_my_projects', 'search_documents', 'get_document_content',
            'get_attendance_summary', 'get_leave_balance', 'get_job_openings',
            'get_budget_status', 'get_party_members', 'get_party_activities'
        ];
        const shouldReflect = enableReflection
            && isEmptyResult(toolResult)
            && reflectionCount < maxReflections
            && !NO_REFLECTION_TOOLS.includes(parsed.action);

        if (shouldReflect) {
            console.log('[ReAct] Empty/Failed result triggered reflection. Result:', JSON.stringify(toolResult, null, 2));
            reflectionCount++;

            const reflection = generateReflection(parsed.action, parsed.actionInput, toolResult);

            messages.push({
                role: 'assistant',
                content: `Thought: ${parsed.thought}\nAction: ${parsed.action}\nAction Input: ${JSON.stringify(parsed.actionInput)}`
            });
            messages.push({
                role: 'user',
                content: `Observation: 工具执行${toolResult.success ? '成功但返回空结果' : '失败'}\n${reflection}`
            });

            continue;
        }

        // 对于查询类工具的空结果，提供友好的空结果说明
        if (NO_REFLECTION_TOOLS.includes(parsed.action) && isEmptyResult(toolResult)) {
            console.log('[ReAct] Query tool returned empty - providing friendly response');
            const emptyMessages = {
                'get_today_schedules': '今天没有安排任何日程。需要我帮您创建新的日程吗？',
                'get_my_tasks': '您目前没有待办任务。需要我帮您创建新任务吗？',
                'get_announcements': '暂时没有新的公告。',
                'search_documents': '未找到相关文档。请尝试使用其他关键词搜索。',
                'get_my_projects': '您目前没有参与任何项目。'
            };
            toolResult.message = emptyMessages[parsed.action] || '查询结果为空。';
            toolResult.data = { empty: true, friendlyMessage: toolResult.message };
        }

        // 7. 将 Observation 加入上下文 (智能截断)
        let observation = toolResult.success
            ? JSON.stringify(toolResult.data || toolResult.message, null, 2)
            : `错误: ${toolResult.message}`;

        // 智能截断：保留结构，添加截断提示
        const MAX_OBS_LENGTH = 5000;
        if (observation.length > MAX_OBS_LENGTH) {
            const truncated = observation.substring(0, MAX_OBS_LENGTH);
            // 尝试在合理的位置截断（如 JSON 对象边界）
            const lastBracket = Math.max(truncated.lastIndexOf('}'), truncated.lastIndexOf(']'));
            if (lastBracket > MAX_OBS_LENGTH * 0.7) {
                observation = truncated.substring(0, lastBracket + 1) + `\n... (已截断，原长度: ${observation.length} 字符)`;
            } else {
                observation = truncated + `\n... (已截断，原长度: ${observation.length} 字符)`;
            }
        }

        messages.push({
            role: 'assistant',
            content: `Thought: ${parsed.thought}\nAction: ${parsed.action}\nAction Input: ${JSON.stringify(parsed.actionInput)}`
        });
        messages.push({
            role: 'user',
            content: `Observation: ${observation}`
        });
    }

    // 达到最大步数，强制生成答案
    console.log('[ReAct] Max steps reached, forcing final answer...');
    messages.push({
        role: 'user',
        content: '已达到最大推理步数，请根据目前获得的信息给出 Final Answer。'
    });

    // 最终答案生成根据任务复杂度选择模型
    const finalDecision = selectModelForTask(message, false, (history || []).length + steps.length, agentProfile);
    console.log(`[ReAct] Final answer model: ${finalDecision.model} (${finalDecision.reason})`);

    const finalResponse = await callLLM(messages, {
        temperature: 0.5,
        model: finalDecision.model
    });
    const finalParsed = parseReActOutput(finalResponse);

    return {
        answer: finalParsed.finalAnswer || finalResponse,
        steps,
        toolCalls,
        maxStepsReached: true
    };
}

/**
 * ReAct 流式响应（用于 SSE）
 */
async function runReActStream(userMessage, history, userId, res, agentProfile = null, conversationId = null) {
    console.log(`[ReAct] Starting runReActStream for user=${userId}, message=${userMessage.substring(0, 50)}`);
    const sendSSE = (data) => {
        res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    try {
        // Phase 6: Notify Frontend about Active Agent
        if (agentProfile) {
            sendSSE({
                type: 'agent_active',
                agent: {
                    name: agentProfile.name,
                    description: agentProfile.description,
                    // Map roles to icons/styles on frontend, or send here
                    code: Object.keys(require('./agents/registry').AGENT_PROFILES).find(key => require('./agents/registry').AGENT_PROFILES[key].name === agentProfile.name)
                }
            });
        }

        const result = await runReActLoop(userId, userMessage, history, {
            conversationId, // [Optimization 3]
            onStep: (stepData) => {
                // 如果是思考步骤，且包含 thought，发送给前端
                if (stepData.type === 'thought' && stepData.thought) {
                    sendSSE({
                        reactStep: stepData.step,
                        thought: stepData.thought,
                        action: stepData.action
                    });
                }
                // 如果是工具调用
                if (stepData.type === 'tool_calling') {
                    sendSSE({
                        toolCall: {
                            tool: stepData.tool,
                            input: stepData.input
                        }
                    });
                }
            }
        }, agentProfile);

        // 流式输出最终答案
        const words = result.answer.split('');
        for (const char of words) {
            sendSSE({ content: char });
            await new Promise(r => setTimeout(r, 10)); // 模拟打字效果
        }

        // Persistence: Save Assistant Message and update last_message (using MemoryService)
        if (conversationId && result.answer) {
            await memoryService.saveMessage(conversationId, { role: 'assistant', content: result.answer });
            await memoryService.updateConversationMeta(conversationId, result.answer);
        }

        sendSSE({ done: true, steps: result.steps.length, toolCalls: result.toolCalls.length });
        res.end();

    } catch (error) {
        sendSSE({ error: error.message });
        res.end();
    }
}

/**
 * 自动摘要助手 (Optimization 3)
 */
async function autoSummarize(conversationId, history) {
    if (!conversationId || !history || history.length < 10) return;

    // 检查是否已经在摘要中，或者上次摘要后是否有足够新内容
    // 简化逻辑：直接调用 LLM 生成摘要
    const prompt = `请简洁地总结以下对话的内容精华（保持在200字以内），以便 AI 助手了解背景：\n\n${history.map(m => `${m.role}: ${m.content}`).join('\n')}\n\n摘要内容：`;

    try {
        const summary = await callLLM([{ role: 'user', content: prompt }], { temperature: 0.1 });
        if (summary) {
            await memoryService.saveSummary(conversationId, summary);
            console.log(`[Memory] Auto-summarized conversation: ${conversationId}`);
        }
    } catch (err) {
        console.error('[Memory] Summarization failed:', err);
    }
}

module.exports = {
    runReActLoop,
    runReActStream,
    parseReActOutput,
    getReActSystemPrompt,
    callLLM,
    MODELS: modelRouter.MODELS
};
