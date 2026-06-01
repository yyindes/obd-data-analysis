/**
 * 企业微信网关服务 (WeCom Gateway)
 * 
 * 功能：
 * 1. 接收企业微信消息回调
 * 2. 消息加解密与签名验证
 * 3. 路由消息到 AI Agent
 * 4. 主动推送消息给用户
 * 
 * @module wecomGateway
 */

const crypto = require('crypto');
const xml2js = require('xml2js');
const fetch = require('node-fetch');
const { query, queryOne, run } = require('../db');
const { getRedis } = require('../db/redis');

// ============ 配置 ============
const WECOM_CONFIG = {
    corpId: process.env.WECOM_CORP_ID,
    agentId: process.env.WECOM_AGENT_ID,
    secret: process.env.WECOM_SECRET,
    token: process.env.WECOM_TOKEN,
    encodingAESKey: process.env.WECOM_AES_KEY,
};

const WECOM_API_BASE = 'https://qyapi.weixin.qq.com/cgi-bin';

// Access Token 缓存 Key
const ACCESS_TOKEN_KEY = 'wecom:access_token';

class WeComGateway {
    constructor() {
        this.aesKey = this.decodeAESKey(WECOM_CONFIG.encodingAESKey);
        this.xmlParser = new xml2js.Parser({ explicitArray: false });
        this.xmlBuilder = new xml2js.Builder({ rootName: 'xml', cdata: true, headless: true });
    }

    /**
     * 解码 AES Key (Base64 -> Buffer)
     */
    decodeAESKey(encodingAESKey) {
        if (!encodingAESKey) return null;
        return Buffer.from(encodingAESKey + '=', 'base64');
    }

    /**
     * 验证消息签名
     */
    verifySignature(signature, timestamp, nonce, echostr = '') {
        const token = WECOM_CONFIG.token;
        const arr = [token, timestamp, nonce, echostr].filter(Boolean).sort();
        const str = arr.join('');
        const hash = crypto.createHash('sha1').update(str).digest('hex');
        return hash === signature;
    }

    /**
     * AES 解密消息
     */
    decryptMessage(encryptedMsg) {
        try {
            const aesKey = this.aesKey;
            const iv = aesKey.slice(0, 16);

            const decipher = crypto.createDecipheriv('aes-256-cbc', aesKey, iv);
            decipher.setAutoPadding(false);

            let decrypted = Buffer.concat([
                decipher.update(Buffer.from(encryptedMsg, 'base64')),
                decipher.final()
            ]);

            // 去除 PKCS7 填充
            const pad = decrypted[decrypted.length - 1];
            decrypted = decrypted.slice(0, decrypted.length - pad);

            // 解析消息体: random(16) + msgLen(4) + msg + corpId
            const msgLen = decrypted.readUInt32BE(16);
            const message = decrypted.slice(20, 20 + msgLen).toString('utf8');
            const corpId = decrypted.slice(20 + msgLen).toString('utf8');

            // 验证 CorpID
            if (corpId !== WECOM_CONFIG.corpId) {
                console.error('[WeCom] CorpID mismatch:', corpId, 'expected:', WECOM_CONFIG.corpId);
                return null;
            }

            return message;
        } catch (error) {
            console.error('[WeCom] Decrypt error:', error.message);
            return null;
        }
    }

    /**
     * AES 加密消息
     */
    encryptMessage(message) {
        try {
            const aesKey = this.aesKey;
            const iv = aesKey.slice(0, 16);

            // 16字节随机串
            const random = crypto.randomBytes(16);
            // 消息长度 (网络字节序)
            const msgLenBuf = Buffer.alloc(4);
            msgLenBuf.writeUInt32BE(Buffer.byteLength(message, 'utf8'), 0);
            // 消息体
            const msgBuf = Buffer.from(message, 'utf8');
            // CorpID
            const corpIdBuf = Buffer.from(WECOM_CONFIG.corpId, 'utf8');

            // 拼接: random + msgLen + msg + corpId
            let data = Buffer.concat([random, msgLenBuf, msgBuf, corpIdBuf]);

            // PKCS7 填充
            const blockSize = 32;
            const padLen = blockSize - (data.length % blockSize);
            const padBuf = Buffer.alloc(padLen, padLen);
            data = Buffer.concat([data, padBuf]);

            // AES 加密
            const cipher = crypto.createCipheriv('aes-256-cbc', aesKey, iv);
            cipher.setAutoPadding(false);
            const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);

            return encrypted.toString('base64');
        } catch (error) {
            console.error('[WeCom] Encrypt error:', error.message);
            return null;
        }
    }

    /**
     * 解析 XML 消息
     */
    async parseXML(xmlString) {
        try {
            const result = await this.xmlParser.parseStringPromise(xmlString);
            return result.xml || result;
        } catch (error) {
            console.error('[WeCom] XML parse error:', error.message);
            return null;
        }
    }

    /**
     * 构建加密响应 XML
     */
    buildEncryptedReply(replyMsg, timestamp, nonce) {
        const encrypted = this.encryptMessage(replyMsg);
        const arr = [WECOM_CONFIG.token, timestamp, nonce, encrypted].sort();
        const signature = crypto.createHash('sha1').update(arr.join('')).digest('hex');

        return `<xml>
<Encrypt><![CDATA[${encrypted}]]></Encrypt>
<MsgSignature><![CDATA[${signature}]]></MsgSignature>
<TimeStamp>${timestamp}</TimeStamp>
<Nonce><![CDATA[${nonce}]]></Nonce>
</xml>`;
    }

    /**
     * 构建文本回复消息
     */
    buildTextReply(toUser, fromUser, content) {
        const timestamp = Math.floor(Date.now() / 1000);
        return `<xml>
<ToUserName><![CDATA[${toUser}]]></ToUserName>
<FromUserName><![CDATA[${fromUser}]]></FromUserName>
<CreateTime>${timestamp}</CreateTime>
<MsgType><![CDATA[text]]></MsgType>
<Content><![CDATA[${content}]]></Content>
</xml>`;
    }

    /**
     * 获取 Access Token (带缓存)
     */
    async getAccessToken() {
        const redis = getRedis();

        // 尝试从 Redis 获取
        if (redis) {
            const cached = await redis.get(ACCESS_TOKEN_KEY);
            if (cached) return cached;
        }

        // 请求新 Token
        const url = `${WECOM_API_BASE}/gettoken?corpid=${WECOM_CONFIG.corpId}&corpsecret=${WECOM_CONFIG.secret}`;
        const response = await fetch(url);
        const data = await response.json();

        if (data.errcode !== 0) {
            console.error('[WeCom] Get access token failed:', data);
            throw new Error(`WeCom API Error: ${data.errmsg}`);
        }

        // 缓存 Token (提前 5 分钟过期)
        if (redis) {
            await redis.set(ACCESS_TOKEN_KEY, data.access_token, 'EX', data.expires_in - 300);
        }

        return data.access_token;
    }

    /**
     * 通过企微用户ID查找 OA 用户
     */
    async findUserByWeComId(wecomUserId) {
        try {
            const binding = await queryOne(`
                SELECT u.id, u.username, u.real_name, u.role, u.department_id
                FROM im_bindings ib
                JOIN users u ON ib.user_id = u.id
                WHERE ib.platform = 'wecom' 
                AND ib.platform_user_id = $1 
                AND ib.is_active = true
            `, [wecomUserId]);
            return binding;
        } catch (error) {
            console.error('[WeCom] Find user error:', error.message);
            return null;
        }
    }

    /**
     * 通过 OA 用户ID获取企微用户ID
     */
    async getWeComUserId(oaUserId) {
        try {
            const binding = await queryOne(`
                SELECT platform_user_id 
                FROM im_bindings 
                WHERE user_id = $1 
                AND platform = 'wecom' 
                AND is_active = true
            `, [oaUserId]);
            return binding?.platform_user_id;
        } catch (error) {
            console.error('[WeCom] Get wecom user id error:', error.message);
            return null;
        }
    }

    /**
     * 处理用户消息 (核心入口)
     */
    async handleMessage(encryptedXml, timestamp, nonce) {
        // 1. 解析加密消息
        const parsed = await this.parseXML(encryptedXml);
        if (!parsed || !parsed.Encrypt) {
            return { error: 'Invalid XML' };
        }

        // 2. 解密消息
        const decryptedXml = this.decryptMessage(parsed.Encrypt);
        if (!decryptedXml) {
            return { error: 'Decrypt failed' };
        }

        // 3. 解析消息内容
        const msg = await this.parseXML(decryptedXml);
        if (!msg) {
            return { error: 'Parse message failed' };
        }

        console.log('[WeCom] Received message:', {
            from: msg.FromUserName,
            type: msg.MsgType,
            content: msg.Content ? msg.Content.substring(0, 100) : 'N/A' // Log first 100 chars
        });

        // Debug Log
        if (msg.Content) {
            console.log(`🔍 [WeCom Debug] Raw Content Hex: ${Buffer.from(msg.Content).toString('hex')}`);
            console.log(`🔍 [WeCom Debug] Raw Content String: ${msg.Content}`);
        }

        // 4. 查找绑定用户
        const user = await this.findUserByWeComId(msg.FromUserName);
        if (!user) {
            // 检查是否为绑定码 (6位字母数字)
            const content = msg.Content ? msg.Content.trim() : '';
            if (msg.MsgType === 'text' && /^[A-Z0-9]{6}$/i.test(content)) {
                // 尝试绑定
                const bindResult = await this.verifyAndBind(content.toUpperCase(), msg.FromUserName);
                if (bindResult.success) {
                    const reply = this.buildTextReply(
                        msg.FromUserName,
                        msg.ToUserName,
                        '✅ 账号绑定成功！\n\n您现在可以直接与 AI 办公助手对话了。\n试试发送：\n"我的待办任务"\n"安排明天上午9点的会议"'
                    );
                    return {
                        reply: this.buildEncryptedReply(reply, timestamp, nonce)
                    };
                } else {
                    // 绑定失败 (无效验证码)
                    const reply = this.buildTextReply(
                        msg.FromUserName,
                        msg.ToUserName,
                        `⚠️ 绑定失败：${bindResult.error}\n\n请检查验证码是否正确或已过期。`
                    );
                    return {
                        reply: this.buildEncryptedReply(reply, timestamp, nonce)
                    };
                }
            }

            // 未绑定且不是验证码 -> 提示绑定
            const reply = this.buildTextReply(
                msg.FromUserName,
                msg.ToUserName,
                '⚠️ 您尚未绑定 OA 账号\n\n请登录 OA 系统，进入「个人中心 → 账号绑定」获取验证码，并在此发送以完成绑定。'
            );
            return {
                reply: this.buildEncryptedReply(reply, timestamp, nonce)
            };
        }

        // 5. 处理不同消息类型
        let replyContent = '';

        if (msg.MsgType === 'text') {
            // 调用 AI Agent 处理 (异步)
            // WeCom requires response within 5s, so we handle AI asynchronously
            this.processWithAI(msg.Content, user).catch(err => {
                console.error('❌ [WeCom] Async AI processing failed:', err);
            });
            // Trigger 200 OK 'success' by returning null reply
            return { reply: null };
        } else if (msg.MsgType === 'event') {
            replyContent = await this.handleEvent(msg, user);
        } else {
            replyContent = '暂时只支持文本消息哦~';
        }

        // 6. 构建回复
        const reply = this.buildTextReply(msg.FromUserName, msg.ToUserName, replyContent);
        return {
            reply: this.buildEncryptedReply(reply, timestamp, nonce)
        };
    }

    /**
     * 调用 AI Agent 处理消息 (异步主动推送)
     */
    async processWithAI(content, user) {
        try {
            const userName = user ? (user.real_name || user.username || 'Unknown') : 'Unknown';
            console.log(`🤖 [WeCom AI] Processing request for user ${userName}: ${content.substring(0, 50)}...`);

            // [Fusion Upgrade] Check Dual Brain Routing
            if (process.env.OPENCLAW_ENABLED === 'true') {
                console.log('🧠 [Fusion] Routing to OpenClaw (Unified Brain)...');
                const openClawBridge = require('./openClawBridge');

                try {
                    // Forward to OpenClaw
                    const answer = await openClawBridge.sendChat(user, content);

                    // Send Active Message back to WeCom
                    await this.sendMessage(user.id, answer);
                    return answer;

                } catch (openClawErr) {
                    console.error('❌ [Fusion] OpenClaw failed:', openClawErr.message);
                    // Fallback to local agent? Or report error?
                    // For "Unified Brain" committed user, we report error to avoid confusion.
                    await this.sendMessage(user.id, `⚠️ OpenClaw Unreachable: ${openClawErr.message}`);
                    return `系统升级中 (OpenClaw Connectivity Error)`;
                }
            }

            // [Legacy] Local ReAct Agent Fallback
            // Lazy load modules to avoid circular dependency
            const reactAgent = require('./reactAgent');
            const runReActLoop = reactAgent.runReActLoop || reactAgent;

            // Verify function
            if (typeof runReActLoop !== 'function') {
                console.error('❌ [WeCom AI] runReActLoop is not a function:', typeof runReActLoop);
                throw new Error('Internal Error: AI Agent module issue');
            }

            // Call ReAct Loop
            console.log('🤖 [WeCom AI] Calling runReActLoop (Local)...');
            const result = await runReActLoop(user.id, content, [], {
                source: 'wecom',
                streamCallback: null,
                maxIterations: 5,
                enableReflection: true,
                conversationId: `wecom-${user.id}-${new Date().toISOString().split('T')[0]}`
            });

            console.log(`✅ [WeCom AI] Result received. Success: ${!result.error}`);

            if (result.error) {
                console.error('❌ [WeCom AI] Agent execution error:', result.error);
                return `抱歉，我现在遇到一点问题：${result.error}`;
            }

            // Format Output for WeCom
            let answer = result.answer || '抱歉，我暂时无法回答这个问题。';

            // Clean up Markdown for WeCom
            answer = answer
                .replace(/^#+\s+(.*)/gm, '📌 $1')  // Headers -> Emoji
                .replace(/\*\*(.*?)\*\*/g, '【$1】')  // Bold -> Brackets
                .replace(/```[\s\S]*?```/g, '[代码块]')  // Code blocks -> Placeholder
                .replace(/\[(.*?)\]\((.*?)\)/g, '$1 ($2)'); // Links -> Text (Url)

            // Truncate if too long (WeCom limit is 2048 bytes)
            if (answer.length > 2000) {
                answer = answer.substring(0, 1900) + '\n\n(内容过长已截断)';
            }

            // Send Active Message
            try {
                await this.sendMessage(user.id, answer);
            } catch (sendErr) {
                console.error('❌ [WeCom AI] Failed to send active message:', sendErr);
            }

            return answer;
        } catch (error) {
            console.error('❌ [WeCom AI] AI processing error stack:', error.stack || error);
            // Don't expose internal stack trace to user
            return '抱歉，系统暂时繁忙，请稍后重试。';
        }
    }

    /**
     * 处理事件消息
     */
    async handleEvent(msg, user) {
        const eventType = msg.Event;

        switch (eventType) {
            case 'subscribe':
                return `👋 欢迎使用 AI 办公助手！

您已成功绑定账号：${user.real_name}

可以直接发送消息与我对话，例如：
• 我的待办任务
• 帮我请假明天一天
• 查询差旅报销标准`;

            case 'enter_agent':
                return `您好，${user.real_name}！有什么可以帮您的吗？`;

            case 'click':
                return await this.handleMenuClick(msg.EventKey, user);

            default:
                return '';
        }
    }

    /**
     * 处理菜单点击
     */
    async handleMenuClick(eventKey, user) {
        switch (eventKey) {
            case 'MY_TASKS':
                return await this.processWithAI('我的待办任务', user);
            case 'MY_SCHEDULE':
                return await this.processWithAI('今天的日程', user);
            case 'MY_APPROVALS':
                return await this.processWithAI('我的待审批', user);
            default:
                return '功能开发中...';
        }
    }

    /**
     * 主动推送消息给用户
     * @param {number} userId OA 用户 ID
     * @param {string} content 消息内容
     * @param {string} msgType 消息类型: text, markdown, textcard
     */
    async sendMessage(userId, content, msgType = 'text') {
        try {
            const wecomUserId = await this.getWeComUserId(userId);
            if (!wecomUserId) {
                console.warn(`[WeCom] sendMessage: User ${userId} not bound to WeCom`);
                return false;
            }

            console.log(`[WeCom] Sending message to OA User ${userId} -> WeCom User ${wecomUserId}`);

            const accessToken = await this.getAccessToken();
            if (!accessToken) {
                console.error('[WeCom] sendMessage: Failed to get access token');
                return false;
            }
            console.log(`[WeCom] Access Token (first 10 chars): ${accessToken.substring(0, 10)}...`);

            const url = `${WECOM_API_BASE}/message/send?access_token=${accessToken}`;

            let body = {
                touser: wecomUserId,
                agentid: WECOM_CONFIG.agentId,
                msgtype: msgType,
            };

            if (msgType === 'text') {
                body.text = { content };
            } else if (msgType === 'markdown') {
                body.markdown = { content };
            } else if (msgType === 'textcard') {
                body.textcard = content;
            }

            console.log(`[WeCom] POST ${url}`, JSON.stringify(body));

            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });

            const result = await response.json();
            console.log('[WeCom] Send Result:', JSON.stringify(result));

            if (result.errcode !== 0) {
                console.error('[WeCom] Send message failed:', result);
                return false;
            }

            console.log(`✅ [WeCom] Message sent to user ${userId}`);
            return true;
        } catch (error) {
            console.error('[WeCom] Send message error:', error.message, error.stack);
            return false;
        }
    }

    /**
     * 发送审批提醒卡片
     */
    async sendApprovalCard(userId, approval) {
        const card = {
            title: '📋 待审批提醒',
            description: `<div class="gray">${new Date().toLocaleString()}</div>\n<div class="normal">${approval.title}</div>\n<div class="highlight">申请人：${approval.applicant}</div>`,
            url: `${process.env.FRONTEND_URL || 'http://localhost'}/workflow?id=${approval.id}`,
            btntxt: '查看详情'
        };

        return await this.sendMessage(userId, card, 'textcard');
    }

    /**
     * 发送日程提醒
     */
    async sendScheduleReminder(userId, schedule) {
        const content = `📅 **日程提醒**\n\n` +
            `> 标题：${schedule.title}\n` +
            `> 时间：${schedule.start_time}\n` +
            `> 地点：${schedule.location || '未设置'}\n\n` +
            `[点击查看详情](${process.env.FRONTEND_URL || 'http://localhost'}/schedules)`;

        return await this.sendMessage(userId, content, 'markdown');
    }

    /**
     * 创建绑定验证码
     */
    async createBindingCode(userId) {
        const code = Math.random().toString(36).substring(2, 8).toUpperCase();
        const redis = getRedis();

        if (redis) {
            // 5 分钟有效
            await redis.set(`wecom:bindcode:${code}`, userId, 'EX', 300);
        }

        return code;
    }

    /**
     * 验证绑定码并完成绑定
     */
    async verifyAndBind(code, wecomUserId) {
        const redis = getRedis();
        if (!redis) {
            return { success: false, error: 'Redis not available' };
        }

        const userId = await redis.get(`wecom:bindcode:${code}`);
        if (!userId) {
            return { success: false, error: '验证码无效或已过期' };
        }

        // 检查是否已绑定
        const existing = await queryOne(`
            SELECT id FROM im_bindings 
            WHERE platform = 'wecom' AND platform_user_id = $1
        `, [wecomUserId]);

        if (existing) {
            return { success: false, error: '该企业微信账号已绑定其他用户' };
        }

        // 创建绑定
        await run(`
            INSERT INTO im_bindings (user_id, platform, platform_user_id, is_active, created_at)
            VALUES ($1, 'wecom', $2, true, NOW())
            ON CONFLICT (user_id, platform) DO UPDATE SET
                platform_user_id = $2,
                is_active = true,
                updated_at = NOW()
        `, [userId, wecomUserId]);

        // 删除验证码
        await redis.del(`wecom:bindcode:${code}`);

        return { success: true, userId };
    }

    /**
     * 解除绑定
     */
    async unbind(userId) {
        try {
            await run(`
                UPDATE im_bindings 
                SET is_active = false, updated_at = NOW()
                WHERE user_id = $1 AND platform = 'wecom'
            `, [userId]);
            return true;
        } catch (error) {
            console.error('[WeCom] Unbind error:', error.message);
            return false;
        }
    }

    /**
     * 获取用户绑定状态
     */
    async getBindingStatus(userId) {
        try {
            const binding = await queryOne(`
                SELECT platform_user_id, is_active, created_at
                FROM im_bindings
                WHERE user_id = $1 AND platform = 'wecom'
            `, [userId]);

            return {
                bound: binding?.is_active || false,
                wecomUserId: binding?.platform_user_id,
                boundAt: binding?.created_at
            };
        } catch (error) {
            console.error('[WeCom] Get binding status error:', error.message);
            return { bound: false };
        }
    }
}

// 单例导出
const wecomGateway = new WeComGateway();

module.exports = {
    wecomGateway,
    WeComGateway
};
