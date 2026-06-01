/**
 * OpenClaw Bridge - 连接 OpenClaw 与 OA AI 能力
 * 
 * 功能:
 * 1. 接收来自 OpenClaw 的消息请求
 * 2. 路由到 ReAct Agent 执行
 * 3. 返回结果给 OpenClaw
 */

const WebSocket = require('ws');
const { runReActLoop } = require('./reactAgent');
const { getDb } = require('../db');
const eventBus = require('./eventBus');

class OpenClawBridge {
    constructor() {
        this.connected = false;
        this.reconnectInterval = 5000;
        // Hostname 'openclaw' is the container name in docker-compose
        this.gatewayUrl = process.env.OPENCLAW_GATEWAY_URL || 'ws://openclaw:18789/gateway';
        this.token = process.env.OPENCLAW_GATEWAY_TOKEN;
        this.agentName = `oa-agent-${process.env.HOSTNAME || 'standalone'}`;

        this.subscribeToEvents();
    }

    /**
     * 连接到 OpenClaw Gateway
     */
    async connect() {
        if (process.env.OPENCLAW_ENABLED !== 'true') return;
        if (this.ws?.readyState === WebSocket.OPEN && this.connected) return;

        return new Promise((resolve) => {
            console.log(`[OpenClawBridge] Connecting to ${this.gatewayUrl}...`);
            this.ws = new WebSocket(this.gatewayUrl, {
                headers: {
                    'x-gateway-token': this.token?.trim() || ''
                }
            });

            this.ws.on('open', () => {
                console.log('[OpenClawBridge] WebSocket opened, waiting for challenge...');
            });

            this.ws.on('message', (data) => this.handleMessage(data, resolve));

            this.ws.on('close', (code, reason) => {
                console.warn(`[OpenClawBridge] Connection closed (${code}: ${reason}), reconnecting...`);
                this.connected = false;
                setTimeout(() => this.connect(), this.reconnectInterval);
            });

            this.ws.on('error', (err) => {
                console.error('[OpenClawBridge] WebSocket error:', err.message);
                resolve();
            });
        });
    }

    /**
     * 向 OpenClaw 注册为 Agent Provider
     */
    register() {
        this.send({
            type: 'register',
            payload: {
                name: this.agentName,
                description: 'OA 智能办公系统 AI 助手',
                capabilities: [
                    'chat',           // 对话
                    'knowledge',      // 知识库查询
                    'workflow',       // 审批流程
                    'schedule',       // 日程管理
                    'hr',             // 人事查询
                    'finance',        // 财务报表
                    'analytics'       // 数据分析
                ]
            }
        });
    }

    /**
     * 处理来自 OpenClaw 的消息
     */
    async handleMessage(data, connectResolve) {
        try {
            const message = JSON.parse(data.toString());

            // 基础协议处理
            if (message.type === 'event') {
                if (message.event === 'connect.challenge') {
                    // 发送握手请求
                    this.send({
                        type: 'req',
                        id: 'handshake-auth',
                        method: 'connect',
                        params: {
                            minProtocol: 3,
                            maxProtocol: 3,
                            client: {
                                id: 'gateway-client',
                                version: '1.0.0',
                                platform: 'node',
                                mode: 'node'
                            },
                            auth: { token: this.token?.trim() || '' }
                        }
                    });
                    return;
                }
                if (message.event === 'tick') {
                    this.send({ type: 'event', event: 'tick.ack' });
                    return;
                }
            }

            if (message.type === 'res' && message.id === 'handshake-auth') {
                if (message.ok) {
                    console.log('[OpenClawBridge] Handshake success, registering...');
                    this.connected = true;
                    this.register();
                    if (connectResolve) connectResolve();
                } else {
                    console.error('[OpenClawBridge] Handshake failed:', message.error?.message);
                }
                return;
            }

            switch (message.type) {
                case 'agent.request':
                    await this.handleAgentRequest(message);
                    break;
                case 'ping':
                    this.send({ type: 'pong' });
                    break;
                default:
                // Default ignore other methods
            }
        } catch (err) {
            console.error('[OpenClawBridge] Message handling error:', err);
        }
    }

    /**
     * 处理 AI Agent 请求
     */
    async handleAgentRequest(message) {
        const { requestId, userId, channelId, content, context } = message.payload;

        try {
            // 1. 查找或创建用户映射
            const user = await this.resolveUser(userId, channelId);

            if (!user) {
                this.sendResponse(requestId, {
                    success: false,
                    error: 'USER_NOT_BOUND',
                    message: '请先在 OA 系统中绑定您的 IM 账号。访问: 设置 → IM 绑定'
                });
                return;
            }

            // 2. 调用 ReAct Agent
            console.log(`[OpenClawBridge] Processing request from user ${user.id}: ${content.substring(0, 50)}...`);

            const result = await runReActLoop(user.id, content, [], {
                source: 'openclaw',
                channel: channelId,
                onStep: (stepEvent) => {
                    this.send({
                        type: 'agent.stream',
                        payload: { requestId, chunk: JSON.stringify(stepEvent) }
                    });
                },
                maxSteps: 10
            });

            // 3. 返回结果
            this.sendResponse(requestId, {
                success: true,
                answer: result.answer,
                toolsUsed: result.toolCalls || [],
                tokensUsed: 0
            });

        } catch (err) {
            console.error('[OpenClawBridge] Agent request error:', err);
            this.sendResponse(requestId, {
                success: false,
                error: err.message
            });
        }
    }

    /**
     * 解析 IM 用户到 OA 用户
     */
    async resolveUser(imUserId, channel) {
        try {
            const db = getDb();
            if (!db) return null;

            const binding = await db.query(`
                SELECT u.* FROM users u
                JOIN im_bindings ib ON u.id = ib.user_id
                WHERE ib.platform = $1 
                AND ib.platform_user_id = $2
                AND ib.is_active = true
            `, [channel, imUserId]);

            return binding.rows[0] || null;
        } catch (e) {
            console.error('[OpenClawBridge] User resolution failed:', e.message);
            return null;
        }
    }

    /**
     * 发送响应
     */
    sendResponse(requestId, data) {
        this.send({
            type: 'agent.response',
            payload: { requestId, ...data }
        });
    }

    /**
     * 向 OpenClaw 发送聊天消息 (Unified Brain Logic)
     */
    async sendChat(user, content) {
        if (!this.connected || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
            throw new Error('OpenClaw Gateway not connected');
        }

        const requestId = require('crypto').randomUUID();

        this.send({
            type: 'req',
            id: requestId,
            method: 'agent',
            params: {
                message: content,
                agentId: 'main',
                idempotencyKey: requestId,
                accountId: user.id?.toString() || user.userid || 'anonymous'
            }
        });

        return new Promise((resolve, reject) => {
            let runId = null;
            let fullAnswer = '';

            const handler = (data) => {
                try {
                    const msg = JSON.parse(data.toString());

                    // 1. 初始响应捕获 runId
                    if (msg.type === 'res' && msg.id === requestId) {
                        if (msg.ok) {
                            runId = msg.payload.runId;
                            // Optionally handle instant answers here if Protocol 3 supports it
                            if (msg.payload.message?.content?.[0]?.text) {
                                fullAnswer = msg.payload.message.content[0].text;
                            }
                        } else {
                            this.ws.off('message', handler);
                            reject(new Error(msg.error?.message || 'OpenClaw request failed'));
                        }
                        return;
                    }

                    // 2. 监听该 runId 的事件 (Protocol 3 使用 agent 或 chat 事件名)
                    if (msg.type === 'event' && (msg.event === 'agent' || msg.event === 'chat') && msg.payload?.runId === runId) {
                        const p = msg.payload;
                        const d = p.data || {};

                        // 提取文本内容 (支持 data.text 或 nested message.content)
                        if (d.text) {
                            if (d.delta) {
                                fullAnswer += d.delta;
                            } else {
                                fullAnswer = d.text; // 全量替换
                            }
                        } else {
                            const contentObj = p.message?.content || p.content;
                            if (contentObj) {
                                let currentText = '';
                                if (Array.isArray(contentObj)) {
                                    contentObj.forEach(c => {
                                        if (c.type === 'text' && c.text) currentText += c.text;
                                        else if (typeof c === 'string') currentText += c;
                                    });
                                } else if (typeof contentObj === 'string') {
                                    currentText = contentObj;
                                } else if (contentObj.text) {
                                    currentText = contentObj.text;
                                }

                                // 避免重复 (如果全量 text 已经更长，则不使用 event 内容)
                                if (currentText && currentText.length > fullAnswer.length) {
                                    fullAnswer = currentText;
                                }
                            }
                        }

                        // 检查完成信号 (lifecycle phase: end 或 status: completed)
                        const isDone = d.phase === 'end' || p.status === 'completed' || p.type === 'done' || msg.event === 'agent.done';
                        if (isDone) {
                            this.ws.off('message', handler);
                            resolve(fullAnswer || 'Done');
                        }
                    }
                } catch (e) { /* ignore */ }
            };

            this.ws.on('message', handler);

            // 90s 超时
            setTimeout(() => {
                this.ws.off('message', handler);
                if (fullAnswer) {
                    resolve(fullAnswer);
                } else {
                    reject(new Error('OpenClaw Task Timeout'));
                }
            }, 90000);
        });
    }

    /**
     * Set up event listeners
     */
    subscribeToEvents() {
        eventBus.on('WORKFLOW_CREATED', async (data) => {
            console.log('[OpenClawBridge] Event Received: WORKFLOW_CREATED', data);
            try {
                const targetUserId = data.assigneeId; // Who needs to action this?
                if (!targetUserId) return;

                // Proactive Notification
                // Simulate a system message to the agent context for this user
                // The Agent will see: "User: [System Notification]..." and reply.
                await this.sendChat(
                    { id: targetUserId },
                    `[System Notification] You have a new workflow pending approval: "${data.title}" (ID: ${data.workflowId}). Please decide if you want to approve or reject result.`
                );
            } catch (e) {
                console.error('[OpenClawBridge] Failed to handle event:', e);
            }
        });
    }

    /**
     * 发送原始消息
     */
    send(data) {
        if (this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(data));
        }
    }
}

// 单例导出
const bridge = new OpenClawBridge();
module.exports = bridge;
