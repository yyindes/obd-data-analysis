/**
 * 专家模型路由服务 (Expert Model Router)
 * 职责：智能分析用户意图，分配最合适的 LLM 模型及配置
 */

const MODELS = {
  FAST: process.env.ROUTER_MODEL || 'qwen2.5:14b',
  DEEP: process.env.AI_MODEL || 'qwen2.5:14b',
  CODER: process.env.CODER_MODEL || 'qwen2.5:14b'
};

// 预定义的模式匹配
const PATTERNS = {
  // 快速反馈任务 (Fact lookup, greeting, simple listing)
  SIMPLE: [
    /你好|早上好|下午好|嘿|hi|hello|你是谁|你叫什么/,
    /查看|查询|列出|获取|搜索|查找|看看|有哪些/,
    /今天|明天|本周|下周|日程|安排|会议|提醒/,
    /任务|待办|进度|状态|完成|未完成/,
    /设备|借用|归还|公告|通知|消息|最新/,
    /联系方式|通讯录|考勤|打卡|请假|假期/,
    /文档|文件|资料|报告|周报/,
    /谢谢|好的|收到|明白|了解/
  ],
  // 深度推理任务 (Complex analysis, writing, optimization)
  COMPLEX: [
    /分析|对比|趋势|预测|评估|洞察|深度|全面/,
    /生成|撰写|起草|编写|总结|规划|策划|设计/,
    /比较|变化|增长|下降|环比|同比|统计/,
    /建议|优化|改进|提升|如何|怎么|方案/,
    /异常|问题|风险|预警|任务分解|复杂/,
    /为何|原因|因果|解释|详情|细节|背景/,
    /影响|后果|关联|深入|研究|调研/,
    /第\d+期|移动源|污染防治|攻坚战|数据分析/
  ]
};

/**
 * 分类任务并返回路由决策
 * @param {string} message - 用户输入
 * @param {Object} context - 上下文信息（如历史记录长度）
 * @returns {Object} { model, strategy, reason }
 */
function classifyAndRoute(message, context = {}) {
  const { historyLength = 0, isThoughtPhase = false } = context;

  // 1. 优先检查显式指令 (未来可扩展)
  if (message.includes('/deep')) {
    return { model: MODELS.DEEP, strategy: 'explicit', reason: 'User forced deep mode' };
  }

  // 2. 检查复杂度模式
  const isComplex = PATTERNS.COMPLEX.some(regex => regex.test(message));
  if (isComplex) {
    return {
      model: MODELS.DEEP,
      strategy: 'deep_first',
      reason: 'Complex intent detected'
    };
  }

  // 3. 检查简单任务模式
  const isSimple = PATTERNS.SIMPLE.some(regex => regex.test(message));

  // 4. 环境/上下文决策
  // 如果是推理中间步骤，且请求不复杂，使用 FAST
  if (isThoughtPhase && !isComplex) {
    return { model: MODELS.FAST, strategy: 'thought_acceleration', reason: 'Intermediate thought phase' };
  }

  // 如果历史记录过长（上下文压力大），对简单任务也建议使用 DEEP 保证稳定性
  if (historyLength > 10 && !isSimple) {
    return { model: MODELS.DEEP, strategy: 'context_safeguard', reason: 'Long conversation context' };
  }

  // 默认回退
  return {
    model: isSimple ? MODELS.FAST : MODELS.DEEP,
    strategy: 'default',
    reason: isSimple ? 'Simple interaction' : 'Defaulting to high precision'
  };
}

/**
 * 统一的大模型调用网关 (Ollama)
 * @param {string} model - 模型名称
 * @param {Array} messages - 对话消息数组 [{role, content}]
 * @param {Object} options - 配置项 {temperature, format}
 */
async function callModel(model, messages, options = {}) {
  const { temperature = 0.3, format = null } = options;
  let OLLAMA_BASE_URL = process.env.OLLAMA_URL || process.env.OLLAMA_HOST || 'http://localhost:11434';
  if (!OLLAMA_BASE_URL.startsWith('http')) {
    OLLAMA_BASE_URL = `http://${OLLAMA_BASE_URL}`;
  }

  // 动态引入 fetch (兼容 ESM/CJS)
  const fetch = (...args) => import('node-fetch').then(({ default: f }) => f(...args));

  try {
    const payload = {
      model,
      messages,
      stream: false,
      format,
      options: {
        temperature,
        num_ctx: 16384 // 统一上下文窗口
      }
    };

    const response = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`LLM API Error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    return data.message?.content || '';
  } catch (error) {
    console.error(`[ModelRouter] Call failed for ${model}:`, error.message);
    throw error;
  }
}

/**
 * Gemini 多模态调用接口
 * @param {string} prompt - 提示词
 * @param {Buffer} imageBuffer - 图片数据
 * @param {string} mimeType - 图片类型
 */
async function callGeminiVision(prompt, imageBuffer, mimeType = 'image/png') {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY 尚未配置，请在 .env 中设置');
  }

  const fetch = (...args) => import('node-fetch').then(({ default: f }) => f(...args));
  const model = process.env.GEMINI_MODEL || 'gemini-1.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  try {
    const payload = {
      contents: [{
        parts: [
          { text: prompt },
          {
            inline_data: {
              mime_type: mimeType,
              data: imageBuffer.toString('base64')
            }
          }
        ]
      }]
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(`Gemini API Error: ${response.status} ${JSON.stringify(errorData)}`);
    }

    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  } catch (error) {
    console.error('[ModelRouter] Gemini Vision Call failed:', error.message);
  }
}

/**
 * 通义千问 (Local Qwen-VL) 多模态调用接口
 * 使用本地部署的 Qwen-VL 服务器 (OpenAI 兼容格式)
 * @param {string} prompt - 提示词
 * @param {Buffer} imageBuffer - 图片数据
 */
async function callQwenVision(prompt, imageBuffer) {
  // 优先使用本地部署的 Qwen-VL
  const localUrl = process.env.LOCAL_LLM_BASE_URL;
  const localModel = process.env.LOCAL_LLM_MODEL || 'Qwen/Qwen-VL-Chat';

  if (!localUrl) {
    // Fallback to DashScope cloud if local not configured
    const apiKey = process.env.DASHSCOPE_API_KEY;
    if (!apiKey) {
      throw new Error('LOCAL_LLM_BASE_URL 或 DASHSCOPE_API_KEY 均未配置');
    }
    // Call DashScope (original logic)
    return await callDashScopeVision(prompt, imageBuffer, apiKey);
  }

  const fetch = (...args) => import('node-fetch').then(({ default: f }) => f(...args));
  const url = `${localUrl}/chat/completions`;

  console.log(`[ModelRouter] Calling Local Qwen-VL at ${url}`);

  try {
    const payload = {
      model: localModel,
      messages: [{
        role: 'user',
        content: [
          { type: 'image_url', image_url: { url: `data:image/png;base64,${imageBuffer.toString('base64')}` } },
          { type: 'text', text: prompt }
        ]
      }],
      max_tokens: 1024
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.LOCAL_LLM_API_KEY || 'empty'}`
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorData = await response.text();
      throw new Error(`Local Qwen-VL Error: ${response.status} ${errorData}`);
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || '';
  } catch (error) {
    console.error('[ModelRouter] Local Qwen Vision Call failed:', error.message);
    throw error;
  }
}

// Helper: DashScope Cloud Fallback
async function callDashScopeVision(prompt, imageBuffer, apiKey) {
  const fetch = (...args) => import('node-fetch').then(({ default: f }) => f(...args));
  const model = process.env.QWEN_MODEL || 'qwen-vl-max';
  const url = 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation';

  const payload = {
    model,
    input: {
      messages: [{
        role: 'user',
        content: [
          { image: `data:image/png;base64,${imageBuffer.toString('base64')}` },
          { text: prompt }
        ]
      }]
    }
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(`DashScope API Error: ${response.status} ${JSON.stringify(errorData)}`);
  }

  const data = await response.json();
  return data.output?.choices?.[0]?.message?.content?.[0]?.text || '';
}

module.exports = {
  MODELS,
  classifyAndRoute,
  callModel,
  callGeminiVision,
  callQwenVision
};
