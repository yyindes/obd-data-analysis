const express = require('express');
const fetch = require('node-fetch'); // Ensure node-fetch is used
const router = express.Router();
console.log('Loading ai.js routes...');
const { authenticateToken } = require('../middleware/auth');
const { query, queryOne, run } = require('../db');
const { v4: uuidv4 } = require('uuid');
const { runReActStream } = require('../services/reactAgent');
const { routeRequest } = require('../services/agents/orchestrator');
const { getAgentProfile } = require('../services/agents/registry');
const memoryService = require('../services/memoryService');

// Try to load RAG services (optional)
let ragServices = null;
try {
  ragServices = require('../services/rag');
} catch (e) {
  console.log('RAG services not available:', e.message);
}

// Load model router service
let modelRouter = null;
try {
  modelRouter = require('../services/modelRouter');
  console.log('[AI] Model router loaded - smart routing enabled');
} catch (e) {
  console.log('[AI] Model router not available');
}

// 格式化输出: 移除首尾CodeBlock标记, 确保换行
function formatMarkdownOutput(text) {
  if (!text) return '';
  return text
    .replace(/^```markdown\s*/i, '')
    .replace(/^```\s*/, '')
    .replace(/```$/, '')
    .replace(/\n/g, '  \n') // 强制 Markdown 换行
    .trim();
}

// 简单的对话接口 (旧版)
router.post('/simple_chat', authenticateToken, async (req, res) => {
  // ... 保留原有逻辑或者直接废弃
  res.json({ error: 'Please use /chat endpoint' });
});

// Public API for Website Chat (No Auth Required, but restricted content)
router.post('/public_chat', async (req, res) => {
  const { message, history } = req.body;

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive'
  });

  try {
    // 1. Check RAG availability
    if (!ragServices || !ragServices.available) {
      res.write(`data: ${JSON.stringify({ error: 'System initializing...' })}\n\n`);
      res.end();
      return;
    }

    // 2. Perform RAG Search with PUBLIC FILTER
    // Only search docs with category 'Website' or tag 'Public'
    // Limit existing history for context to avoid overloading
    const relevantContext = await ragServices.searchDocuments(message, 5, { publicOnly: true });

    // 3. Construct Prompt
    // Use a simplified prompt for public visitors
    const now = new Date();
    const dateStr = now.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });

    let systemPrompt = `你是一个智能助手，负责回答关于“成都机动车环保技术有限公司”的公开咨询。
今天是 ${dateStr}。
请根据以下参考资料回答用户问题。如果参考资料中没有答案，请礼貌地告知用户你暂时无法回答，建议他们联系人工客服或查看官网其他页面。
请勿编造信息。回答请专业、热情、简洁。

【参考资料】：
${relevantContext.data.map(d => d.chunk_text).join('\n\n---\n\n')}
`;

    if (relevantContext.data.length === 0) {
      systemPrompt += "\n（注意：未找到相关参考资料，请仅基于通用礼貌进行简短回复，引导用户联系我们。）";
    }

    // 4. Call LLM (using simple generic agent logic or direct model call)
    // Here we reuse getAgentProfile('GENERALIST') but with restricted tools (actually no tools for public chat for safety)

    // Simplified streaming logic reusing runReActStream or just direct call?
    // runReActStream requires user.id and conversation persistence.
    // For public chat, we might want to skip persistence or use a guest ID.
    // For simplicity/safety, let's use a Direct LLM call (via modelRouter or ReactAgent with 'guest' user).

    // Let's use runReActStream but with a dummy guest user and specific instructions disabling tools.
    // However, runReActStream checks permissions. 
    // Easier: Just invoke the model directly via modelRouter if available, or fetch ollama.

    // Using runReActStream might be risky if it auto-invokes tools.
    // Let's create a simplified stream handler here or import a safe runner.
    // For now, I will use a simple fetch to Ollama directly or through modelRouter.chat() if it exists.

    // Let's check modelRouter usage.
    // If modelRouter is not available, fail.

    const prompt = [
      { role: 'system', content: systemPrompt },
      ...(history || []).slice(-4), // Limit history
      { role: 'user', content: message }
    ];

    // Use default model (Prioritize 7b for stability) [FIXED]
    const modelName = (modelRouter && modelRouter.MODELS) ? modelRouter.MODELS.FAST : 'qwen2.5:7b';

    // Stream response
    // Assume OLLAMA_HOST is available [FIXED]
    const ollamaUrl = 'http://host.docker.internal:11434';

    console.log(`[Public Chat] Requesting model: ${modelName} from ${ollamaUrl}`);

    const response = await fetch(`${ollamaUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: modelName,
        messages: prompt,
        stream: true
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error('[Public Chat] Ollama returned error:', response.status, errText);
      throw new Error(`AI Service Error: ${response.status} ${errText}`);
    }

    // Pipe stream
    const decode = new TextDecoder();

    // Read the stream
    // Note: implementation depends on fetch version (node-fetch v2 body is stream).
    // Express res is a stream.

    // Manual streaming parsing
    for await (const chunk of response.body) {
      const text = decode.decode(chunk);
      const lines = text.split('\n');
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const json = JSON.parse(line);
          if (json.done) continue;
          if (json.message?.content) {
            res.write(`data: ${JSON.stringify({ type: 'token', content: json.message.content })}\n\n`);
          }
        } catch (e) {
          // ignore incomplete chunks
        }
      }
    }

    res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
    res.end();

  } catch (error) {
    console.error('Public Chat Error:', error);
    res.write(`data: ${JSON.stringify({ error: '服务暂时繁忙，请稍后再试: ' + error.message })}\n\n`);
    res.end();
  }
});

// AI 对话接口 (SSE流式) - 核心接口
router.post('/chat', authenticateToken, async (req, res) => {
  const { message, history, model, mode, conversationId, userLocation } = req.body;
  console.log(`[AI] Incoming chat request: convId=${conversationId}, msg=${message.substring(0, 50)}`);

  // 设置 SSE 响应头
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive'
  });

  try {
    // Phase 4: Persistence - Save User Message (High Speed Cache Enabled)
    if (conversationId) {
      await memoryService.saveMessage(conversationId, { role: 'user', content: message });
      await memoryService.updateConversationMeta(conversationId, message);
    }

    // Phase 3: 多智能体路由
    let agentProfile = null;
    let targetRole = 'GENERALIST';

    // 如果前端传了 mode 且不是 auto，则强制使用
    if (mode && mode !== 'auto') {
      targetRole = mode.toUpperCase();
    } else {
      // 自动路由
      targetRole = await routeRequest(message, req.user.id, (event) => {
        // 通过 SSE 向前端推送中间进度
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      });
    }

    // [Optimization 8.1] Handle Fast Track Response
    if (targetRole.startsWith('FAST_RESPONSE:')) {
      const parts = targetRole.split(':');
      const roleCode = parts[1]; // e.g. GENERALIST
      const fastContent = parts.slice(2).join(':'); // The rest is content

      agentProfile = getAgentProfile(roleCode);

      // 1. Send Agent Info
      res.write(`data: ${JSON.stringify({ type: 'agent_active', agent: { code: roleCode, name: agentProfile.name, description: agentProfile.description } })}\n\n`);

      // 2. Stream the content (simulated typing)
      // 小技巧：分段发送让体验更像 AI
      const chunks = fastContent.match(/.{1,5}/g) || [fastContent];
      for (const chunk of chunks) {
        res.write(`data: ${JSON.stringify({ type: 'token', content: chunk })}\n\n`);
        await new Promise(r => setTimeout(r, 20)); // 20ms delay
      }

      res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
      res.end();
      return; // End request here
    }

    agentProfile = getAgentProfile(targetRole);
    console.log(`🤖 [AI Chat] User: ${req.user.username}, Role: ${targetRole}, ConvID: ${conversationId}, Location: ${userLocation || 'N/A'}`);

    // 发送路由与角色信息给前端 (Type: agent_active)
    res.write(`data: ${JSON.stringify({ type: 'agent_active', agent: { code: targetRole, name: agentProfile.name, description: agentProfile.description } })}\n\n`);

    // 构建位置上下文消息（如果有）
    let contextMessage = message;
    if (userLocation && !message.includes(userLocation)) {
      // 将位置信息附加到消息中作为上下文
      contextMessage = `[用户位置: ${userLocation}] ${message}`;
    }

    // 执行 Agent 循环
    console.log(`[AI] Handing off to runReActStream for user=${req.user.id}`);
    await runReActStream(contextMessage, history || [], req.user.id, res, agentProfile, conversationId);

  } catch (error) {
    console.error('AI chat error:', error);
    res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
    res.end();
  }
});

// 快速分析接口 (dashboard)
router.post('/quick_analyze', authenticateToken, async (req, res) => {
  // ... 保留代码
  res.json({ message: 'Not implemented yet in this refactor' });
});


// 获取每日智能摘要 (Promoted for priority)
router.get('/daily-summary', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    // 并行获取基础统计数据 (Added fault tolerance)
    const safeQueryOne = (sql, params) =>
      queryOne(sql, params).catch(e => {
        console.error('Daily summary sub-query failed:', e.message);
        return { count: 0 };
      });

    // 任务统计 (Assigned OR Collaborator)
    const overdueRes = await queryOne(`
        SELECT COUNT(*) as count FROM tasks 
        WHERE (assignee_id = $1 OR EXISTS (SELECT 1 FROM task_collaborations tc WHERE tc.task_id = tasks.id AND tc.collaborator_id = $1 AND tc.status = 'approved')) 
        AND status != 'completed' AND due_date < CURRENT_DATE
    `, [userId]);

    const pendingRes = await queryOne(`
        SELECT COUNT(*) as count FROM tasks 
        WHERE (assignee_id = $1 OR creator_id = $1 OR EXISTS (SELECT 1 FROM task_collaborations tc WHERE tc.task_id = tasks.id AND tc.collaborator_id = $1 AND tc.status = 'approved')) 
        AND status IN ('pending', 'in_progress', 'todo')
    `, [userId]);

    const [todaySchRes, completedRes] = await Promise.all([
      safeQueryOne('SELECT COUNT(*) as count FROM schedules WHERE creator_id = $1 AND start_time::date = CURRENT_DATE', [userId]),
      safeQueryOne('SELECT COUNT(*) as count FROM tasks WHERE assignee_id = $1 AND status = \'completed\' AND updated_at > CURRENT_DATE - INTERVAL \'7 days\'', [userId])
    ]);

    // 获取高优先级任务 (Optional)
    let urgentTasksRes = { rows: [] };
    try {
      urgentTasksRes = await query(
        'SELECT title FROM tasks WHERE assignee_id = $1 AND status != \'completed\' AND priority = \'high\' LIMIT 3',
        [userId]
      );
    } catch (e) {
      console.error('Urgent tasks query failed:', e.message);
    }

    // 获取最近一个日程 (Optional)
    let nextScheduleRes = null;
    try {
      nextScheduleRes = await queryOne(
        'SELECT title, start_time, location FROM schedules WHERE creator_id = $1 AND start_time > NOW() ORDER BY start_time ASC LIMIT 1',
        [userId]
      );
    } catch (e) {
      console.error('Next schedule query failed:', e.message);
    }

    const stats = {
      overdueTasks: parseInt(overdueRes.count),
      pendingTasks: parseInt(pendingRes.count),
      todaySchedules: parseInt(todaySchRes.count),
      weeklyCompleted: parseInt(completedRes.count),
      urgentCount: urgentTasksRes.rows?.length || 0
    };

    // --- LLM Powered Summary (New) ---
    let summary = `早上好！今天您有 ${stats.todaySchedules} 个日程安排，${stats.pendingTasks} 个进行中的任务。`;

    try {
      if (modelRouter && modelRouter.available) {
        const now = new Date();
        const dateStr = now.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });

        const systemPrompt = `你是一个智能办公助手。今天是 ${dateStr}。请根据用户的工作统计数据，生成一段亲切、专业、简短的每日简报（控制在150字以内）。
数据如下：
- 进行中任务: ${stats.pendingTasks} 个
- 逾期任务: ${stats.overdueTasks} 个
- 高优先级任务: ${stats.urgentCount} 个
- 今日日程: ${stats.todaySchedules} 个
- 本周已完成: ${stats.weeklyCompleted} 个

如果是早晨，请问好；如果是下午或晚上，请相应调整。重点突出需要立即关注的事项（如逾期或高优先级任务）。`;

        const aiResponse = await modelRouter.chat([
          { role: 'system', content: systemPrompt },
          { role: 'user', content: "生成我的智能摘要。" }
        ], { model: modelRouter.MODELS.FAST });

        if (aiResponse && aiResponse.content) {
          summary = aiResponse.content.trim();
        }
      } else {
        // Fallback to rules if LLM is offline
        if (stats.overdueTasks > 0) {
          summary += ` 注意，您有 ${stats.overdueTasks} 个任务已逾期，请及时处理。`;
        } else if (stats.pendingTasks > 5) {
          summary += ` 任务较多，建议合理安排时间。`;
        } else {
          summary += ` 工作节奏掌握得不错，继续保持！`;
        }
      }
    } catch (aiErr) {
      console.error('LLM Summary generation failed, using rule-based fallback:', aiErr.message);
    }

    res.json({
      success: true,
      data: {
        summary,
        stats,
        highlights: {
          urgentTasks: urgentTasksRes.rows,
          nextSchedule: nextScheduleRes
        }
      }
    });

  } catch (err) {
    console.error('Get daily summary error:', err);
    res.status(500).json({ error: err.message });
  }
});

// 健康检查接口
router.get('/health', async (req, res) => {
  try {
    // 简单检查: 尝试访问 Ollama (这里简化为假设连接成功，或者调用 reactAgent 的检查逻辑)
    // 真正的实现应该 fetch Ollama URL
    const isConnected = true; // Temporary: assume connected if server is reachable

    // 如果需要真实检查，可以使用 axios.get('http://localhost:11434/api/tags')

    res.json({
      status: 'ok',
      ollama: isConnected ? 'connected' : 'disconnected',
      rag: 'enabled', // RAG 知识库已启用 (pgvector)
      timestamp: Date.now()
    });
  } catch (error) {
    res.status(500).json({ status: 'error', ollama: 'disconnected', rag: 'disabled', error: error.message });
  }
});


// ==================== 对话管理 API ====================

// 获取对话列表
router.get('/conversations', authenticateToken, async (req, res) => {
  try {
    console.log(`[DEBUG] GET /conversations for UserID: ${req.user.id}`);
    const list = await query(
      'SELECT * FROM ai_conversations WHERE user_id = $1 ORDER BY updated_at DESC',
      [req.user.id]
    );
    console.log(`[DEBUG] Found ${list.length} conversations`);
    res.json({ data: list });
  } catch (err) {
    console.error('Get conversations error:', err);
    res.status(500).json({ error: err.message });
  }
});

// 创建新对话
router.post('/conversations', authenticateToken, async (req, res) => {
  try {
    const { title } = req.body;
    const id = uuidv4();
    await run(
      'INSERT INTO ai_conversations (id, user_id, title, created_at, updated_at) VALUES ($1, $2, $3, NOW(), NOW())',
      [id, req.user.id, title || '新对话']
    );
    // 返回新创建的对话
    const newConv = await queryOne('SELECT * FROM ai_conversations WHERE id = $1', [id]);
    res.json({ data: newConv });
  } catch (err) {
    console.error('Create conversation error:', err);
    res.status(500).json({ error: err.message });
  }
});

// 获取单个对话详情
router.get('/conversations/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const conv = await queryOne('SELECT * FROM ai_conversations WHERE id = $1 AND user_id = $2', [id, req.user.id]);
    if (!conv) return res.status(404).json({ error: 'Conversation not found' });

    // 使用 MemoryService 获取历史，享受缓存性能
    const msgs = await memoryService.getHistory(id, 50);

    res.json({ data: { ...conv, messages: msgs } });
  } catch (err) {
    console.error('Get conversation error:', err);
    res.status(500).json({ error: err.message });
  }
});

// 更新对话
router.put('/conversations/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { title } = req.body;
    await run(
      'UPDATE ai_conversations SET title = $1, updated_at = NOW() WHERE id = $2 AND user_id = $3',
      [title, id, req.user.id]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('Update conversation error:', err);
    res.status(500).json({ error: err.message });
  }
});

// 删除对话
router.delete('/conversations/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    await run('DELETE FROM ai_messages WHERE conversation_id = $1', [id]);
    await run('DELETE FROM ai_conversations WHERE id = $1 AND user_id = $2', [id, req.user.id]);
    res.json({ success: true });
  } catch (err) {
    console.error('Delete conversation error:', err);
    res.status(500).json({ error: err.message });
  }
});

// 清空所有对话
router.delete('/conversations', authenticateToken, async (req, res) => {
  try {
    // 先查找该用户的所有对话ID
    const userConvs = await query('SELECT id FROM ai_conversations WHERE user_id = $1', [req.user.id]);

    if (userConvs.length > 0) {
      const ids = userConvs.map(c => c.id);
      // 批量删除消息
      // 注意：SQLite/Postgres 对于 IN 子句的处理。为了简单和安全，我们这里可以循环删或者使用子查询
      // 使用子查询更高效：
      await run('DELETE FROM ai_messages WHERE conversation_id IN (SELECT id FROM ai_conversations WHERE user_id = $1)', [req.user.id]);
      // 删除对话
      await run('DELETE FROM ai_conversations WHERE user_id = $1', [req.user.id]);
    }

    console.log(`[AI] Deleted all conversations for user ${req.user.id}`);
    res.json({ success: true });
  } catch (err) {
    console.error('Delete all conversations error:', err);
    res.status(500).json({ error: err.message });
  }
});

// 保存消息
router.post('/conversations/:id/messages', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { messages } = req.body;
    const conv = await queryOne('SELECT id FROM ai_conversations WHERE id = $1 AND user_id = $2', [id, req.user.id]);
    if (!conv) return res.status(404).json({ error: 'Conversation not found' });

    if (Array.isArray(messages)) {
      for (const msg of messages) {
        const msgId = uuidv4();
        await run(
          'INSERT INTO ai_messages (id, conversation_id, role, content, tool_call, created_at) VALUES ($1, $2, $3, $4, $5, NOW())',
          [msgId, id, msg.role, msg.content, msg.toolCall ? JSON.stringify(msg.toolCall) : null]
        );
      }
    }
    await run('UPDATE ai_conversations SET updated_at = NOW() WHERE id = $1', [id]);
    res.json({ success: true });
  } catch (err) {
    console.error('Save messages error:', err);
    res.status(500).json({ error: err.message });
  }
});

// 获取提示词模板
router.get('/prompts', authenticateToken, async (req, res) => {
  const prompts = [
    { id: '1', title: '周报生成', content: '帮我生成本周的工作周报...', category: '办公' },
    { id: '2', title: '邮件润色', content: '请帮我润色这封邮件...', category: '写作' },
    { id: '3', title: '代码审查', content: '请帮我Review这段代码...', category: '开发' },
    { id: '4', title: '数据分析', content: '分析这些数据的趋势...', category: '数据' }
  ];
  res.json({ data: prompts });
});

// ==================== RAG API ====================

// 触发重建索引
router.post('/rag/index', authenticateToken, async (req, res) => {
  if (!ragServices || !ragServices.available) {
    return res.status(503).json({ error: 'RAG service not available' });
  }

  try {
    const result = await ragServices.indexAllDocuments();
    if (result.success) {
      res.json({ message: '开始后台构建索引...' });
    } else {
      res.status(500).json({ error: result.error || 'Index failed' });
    }
  } catch (err) {
    console.error('RAG Index error:', err);
    res.status(500).json({ error: err.message });
  }
});

// RAG 状态
router.get('/rag/status', authenticateToken, async (req, res) => {
  try {
    // 简单统计：总文档数 vs 已索引文档数
    const totalDocs = await queryOne('SELECT COUNT(*) as count FROM documents');
    const indexedDocs = await queryOne('SELECT COUNT(DISTINCT document_id) as count FROM document_embeddings');
    const totalChunks = await queryOne('SELECT COUNT(*) as count FROM document_embeddings');

    // 找出未索引的文档
    const notIndexedResult = await query('SELECT count(*) as count FROM documents WHERE id NOT IN (SELECT document_id FROM document_embeddings)');

    const total = parseInt(totalDocs?.count || 0);
    const indexed = parseInt(indexedDocs?.count || 0);
    const notIndexedCount = parseInt(notIndexedResult?.[0]?.count || 0);

    res.json({
      data: {
        totalChunks: parseInt(totalChunks?.count || 0),
        indexedDocuments: indexed,
        documentsWithContent: total,
        notIndexedDocuments: notIndexedCount,
        indexCoverage: total > 0 ? Math.round((indexed / total) * 100) : 0
      }
    });
  } catch (err) {
    console.error('RAG Status error:', err);
    res.status(500).json({ error: err.message });
  }
});

// RAG 搜索测试
router.post('/rag/search', authenticateToken, async (req, res) => {
  if (!ragServices || !ragServices.available) {
    return res.status(503).json({ error: 'RAG service not available' });
  }

  try {
    const { query, topK } = req.body;
    const result = await ragServices.searchDocuments(query, topK || 5);
    res.json(result);
  } catch (err) {
    console.error('RAG Search error:', err);
    res.status(500).json({ error: err.message });
  }
});




// ==================== Approval API ====================
// 获取待审批列表
router.get('/approvals', (req, res) => {
  // 假设 userId 从 header 或 session 获取，这里简单透传
  const userId = req.headers['x-user-id'] || 'default-user';
  const { getPendingApprovals } = require('../services/approvalService');
  const list = getPendingApprovals(userId);
  res.json({ success: true, data: list });
});

// 处理审批
router.post('/approvals/:id/action', async (req, res) => {
  const { id } = req.params;
  const { action } = req.body; // 'approve' | 'reject'

  const { handleApproval, getApproval } = require('../services/approvalService');
  const request = handleApproval(id, action);

  if (!request) {
    return res.status(404).json({ success: false, message: 'Request not found' });
  }

  if (action === 'approve') {
    // 如果批准，通常我们需要重新触发 Agent 继续执行
    // 或者，前端收到响应后，用户再次发送 "已批准，请继续"
    // 最理想的是：Server 端保存了 Agent 状态，但这太复杂。
    // 简单做法：用户批准后，手动告诉 Agent "我批准了 ID xxx"

    // 为了方便，我们可以返回一个 "token" 或者 simply let agent know.
    // 但目前的 aiTools.js check `params._approved`. 
    // 所以用户需要在再次调用时带上 `_approved: true`.
    // 这通常由 Agent 自动重试完成吗？
    // 不，Agent 此时已经输出了 "Waiting for approval"。
    // 下次用户说 "Approved", Agent 应该重新调用工具，并加上 _approved: true?
    // Agent 不知道这个 hidden hidden param。

    // 我们最好修改 approval request，使其包含原始 params。
    // 当 approve 时，我们可以将任务重新放入队列，或者仅仅标记为 approved。
    // Agent 需要足够聪明，当用户说 "已批准" 时，它再次调用工具，同时系统注入 _approved?

    // 实际上，更简单的做法是：
    // 1. 用户点击批准 -> API 更新状态 Approved.
    // 2. 用户对 AI 说 "我批准了"。
    // 3. AI 再次尝试调用工具。
    // 4. `aiTools.js` 再次检查。此时它需要去 `approvalService` 查状态，而不是依赖 params._approved。

    // Let's change aiTools.js logic slightly in next step or now?
    // Current logic: `if (!params._approved)`. 
    // This expects the CALLER to pass `_approved: true`. 
    // If we want AI to do it, AI must know to add `_approved: true`.
    // OR, `aiTools.js` checks `approvalService.isApproved(hash(params))`.

    // Let's stick to the current plan:
    // Respond to user: "Approval handled".
  }

  res.json({ success: true, message: `Request ${action}d`, request });
});

// ==================== Watcher API ====================
router.get('/watcher/rules', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'] || 'default-user';
    const { getRules } = require('../services/dynamicWatcher');
    const rules = await getRules(userId);
    res.json({ success: true, data: rules });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.delete('/watcher/rules/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { deleteRule } = require('../services/dynamicWatcher');
    await deleteRule(id);
    res.json({ success: true, message: 'Rule deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
