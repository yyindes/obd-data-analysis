/**
 * 企业微信路由
 * 
 * 提供以下接口：
 * - POST /api/wecom/callback  企业微信消息回调
 * - GET  /api/wecom/callback  URL 验证
 * - GET  /api/wecom/bindcode  生成绑定验证码
 * - POST /api/wecom/bind      完成绑定
 * - POST /api/wecom/unbind    解除绑定
 * - GET  /api/wecom/status    查询绑定状态
 * 
 * @module routes/wecom
 */

const express = require('express');
const router = express.Router();
const { wecomGateway } = require('../services/wecomGateway');
const { authenticateToken } = require('../middleware/auth');

/**
 * GET /api/wecom/callback
 * 企业微信 URL 验证 (首次配置时使用)
 */
router.get('/callback', (req, res) => {
    const { msg_signature, timestamp, nonce, echostr } = req.query;

    console.log('[WeCom Route] URL verification request');

    // 验证签名
    const isValid = wecomGateway.verifySignature(msg_signature, timestamp, nonce, echostr);

    if (isValid) {
        // 解密 echostr 并返回
        const decrypted = wecomGateway.decryptMessage(echostr);
        console.log('[WeCom Route] URL verification success');
        res.send(decrypted);
    } else {
        console.error('[WeCom Route] URL verification failed');
        res.status(403).send('Signature verification failed');
    }
});

/**
 * POST /api/wecom/callback
 * 接收企业微信消息回调
 */
router.post('/callback',
    // 1. Debug Middleware: Log headers
    (req, res, next) => {
        console.log('🔍 [WeCom Debug] Received POST /callback');
        console.log('🔍 [WeCom Debug] Content-Type:', req.headers['content-type']);
        console.log('🔍 [WeCom Debug] Query:', JSON.stringify(req.query));
        next();
    },
    // 2. Body Parser: Capture ALL content types as raw buffer
    express.raw({ type: '*/*' }),
    async (req, res) => {
        const { msg_signature, timestamp, nonce } = req.query;

        // Convert raw buffer to string
        let xmlBody = '';
        if (req.body) {
            if (Buffer.isBuffer(req.body)) {
                xmlBody = req.body.toString('utf8');
            } else if (typeof req.body === 'string') {
                xmlBody = req.body;
            } else if (typeof req.body === 'object') {
                // Should not happen with express.raw but just in case
                console.warn('⚠️ [WeCom Debug] Body is object, trying to stringify or use as is');
                xmlBody = JSON.stringify(req.body);
            }
        }

        console.log('🔍 [WeCom Debug] Body Length:', xmlBody.length);
        if (xmlBody.length < 500) {
            console.log('🔍 [WeCom Debug] Body Content:', xmlBody);
        }

        try {
            // 处理消息
            const result = await wecomGateway.handleMessage(xmlBody, timestamp, nonce);

            if (result.error) {
                console.error('❌ [WeCom Route] Handle message error:', result.error);
                res.status(200).send('success');
                return;
            }

            if (result.reply) {
                console.log('✅ [WeCom Route] Replying with XML');
                res.set('Content-Type', 'application/xml');
                res.send(result.reply);
            } else {
                console.log('✅ [WeCom Route] No reply needed, sending success');
                res.send('success');
            }
        } catch (error) {
            console.error('❌ [WeCom Route] Callback error:', error);
            res.status(200).send('success');
        }
    });

/**
 * GET /api/wecom/bindcode
 * 生成企业微信绑定验证码
 * 需要登录
 */
router.get('/bindcode', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;

        // 检查是否已绑定
        const status = await wecomGateway.getBindingStatus(userId);
        if (status.bound) {
            return res.status(400).json({
                success: false,
                error: '您已绑定企业微信，如需重新绑定请先解除'
            });
        }

        // 生成验证码
        const code = await wecomGateway.createBindingCode(userId);

        res.json({
            success: true,
            data: {
                code,
                expiresIn: 300, // 5分钟
                instruction: `请在企业微信中向 AI 助手发送验证码：${code}`
            }
        });
    } catch (error) {
        console.error('[WeCom Route] Generate bindcode error:', error);
        res.status(500).json({ success: false, error: '生成验证码失败' });
    }
});

/**
 * POST /api/wecom/bind
 * 通过验证码完成绑定 (由企微消息触发)
 * 此接口由 wecomGateway 内部调用，不对外暴露
 */
router.post('/bind', async (req, res) => {
    const { code, wecomUserId } = req.body;

    if (!code || !wecomUserId) {
        return res.status(400).json({ success: false, error: '参数不完整' });
    }

    try {
        const result = await wecomGateway.verifyAndBind(code, wecomUserId);
        res.json(result);
    } catch (error) {
        console.error('[WeCom Route] Bind error:', error);
        res.status(500).json({ success: false, error: '绑定失败' });
    }
});

/**
 * POST /api/wecom/unbind
 * 解除企业微信绑定
 * 需要登录
 */
router.post('/unbind', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const success = await wecomGateway.unbind(userId);

        if (success) {
            res.json({ success: true, message: '已解除绑定' });
        } else {
            res.status(500).json({ success: false, error: '解除绑定失败' });
        }
    } catch (error) {
        console.error('[WeCom Route] Unbind error:', error);
        res.status(500).json({ success: false, error: '解除绑定失败' });
    }
});

/**
 * GET /api/wecom/status
 * 查询绑定状态
 * 需要登录
 */
router.get('/status', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const status = await wecomGateway.getBindingStatus(userId);

        res.json({
            success: true,
            data: status
        });
    } catch (error) {
        console.error('[WeCom Route] Get status error:', error);
        res.status(500).json({ success: false, error: '查询状态失败' });
    }
});

/**
 * POST /api/wecom/send
 * 主动发送消息 (管理员/系统调用)
 * 需要登录 + 管理员权限
 */
router.post('/send', authenticateToken, async (req, res) => {
    // 检查管理员权限
    if (req.user.role !== 'admin' && req.user.role !== 'super_admin') {
        return res.status(403).json({ success: false, error: '无权限' });
    }

    const { userId, content, msgType = 'text' } = req.body;

    if (!userId || !content) {
        return res.status(400).json({ success: false, error: '参数不完整' });
    }

    try {
        const success = await wecomGateway.sendMessage(userId, content, msgType);

        if (success) {
            res.json({ success: true, message: '发送成功' });
        } else {
            res.status(500).json({ success: false, error: '发送失败，用户可能未绑定企业微信' });
        }
    } catch (error) {
        console.error('[WeCom Route] Send error:', error);
        res.status(500).json({ success: false, error: '发送失败' });
    }
});

/**
 * POST /api/wecom/broadcast
 * 群发消息 (管理员)
 */
router.post('/broadcast', authenticateToken, async (req, res) => {
    if (req.user.role !== 'admin' && req.user.role !== 'super_admin') {
        return res.status(403).json({ success: false, error: '无权限' });
    }

    const { userIds, content, msgType = 'markdown' } = req.body;

    if (!userIds || !Array.isArray(userIds) || !content) {
        return res.status(400).json({ success: false, error: '参数不完整' });
    }

    try {
        const results = await Promise.all(
            userIds.map(userId => wecomGateway.sendMessage(userId, content, msgType))
        );

        const successCount = results.filter(Boolean).length;

        res.json({
            success: true,
            data: {
                total: userIds.length,
                sent: successCount,
                failed: userIds.length - successCount
            }
        });
    } catch (error) {
        console.error('[WeCom Route] Broadcast error:', error);
        res.status(500).json({ success: false, error: '群发失败' });
    }
});

module.exports = router;
