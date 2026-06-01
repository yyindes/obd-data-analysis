/**
 * Casdoor 认证服务
 * 使用 Casdoor REST API 进行用户认证
 */

const { SDK } = require('casdoor-nodejs-sdk');
const axios = require('axios');

// Casdoor 配置（从环境变量读取）
const casdoorConfig = {
    endpoint: process.env.CASDOOR_ENDPOINT || 'http://localhost:8000',
    clientId: process.env.CASDOOR_CLIENT_ID || '',
    clientSecret: process.env.CASDOOR_CLIENT_SECRET || '',
    certificate: process.env.CASDOOR_CERTIFICATE || '',
    orgName: process.env.CASDOOR_ORG_NAME || 'built-in',
    appName: process.env.CASDOOR_APP_NAME || 'app-built-in',
};

let sdk = null;

/**
 * 检查 Casdoor 是否已启用且配置完整
 */
const isEnabled = () => {
    return !!(casdoorConfig.clientId && casdoorConfig.clientSecret);
};

/**
 * 获取 Casdoor 服务详情（用于状态监控）
 */
const getStatus = () => {
    return {
        enabled: isEnabled(),
        endpoint: casdoorConfig.endpoint,
        appName: casdoorConfig.appName,
        orgName: casdoorConfig.orgName
    };
};

/**
 * 初始化 Casdoor SDK
 */
const initCasdoor = () => {
    if (!casdoorConfig.clientId || !casdoorConfig.clientSecret) {
        console.warn('[Casdoor] ⚠️ 未配置 CASDOOR_CLIENT_ID 或 CASDOOR_CLIENT_SECRET，使用降级模式');
        return null;
    }

    try {
        sdk = new SDK(casdoorConfig);
        console.log('[Casdoor] ✅ SDK 初始化成功');
        return sdk;
    } catch (error) {
        console.error('[Casdoor] ❌ SDK 初始化失败:', error.message);
        return null;
    }
};

/**
 * 通过密码验证用户（使用 Casdoor REST API）
 * @param {string} username 
 * @param {string} password 
 * @returns {Promise<{success: boolean, user?: object, token?: string, error?: string}>}
 */
const authenticateUser = async (username, password) => {
    try {
        // 使用 Casdoor 的 login API
        const loginResponse = await axios.post(`${casdoorConfig.endpoint}/api/login`, {
            application: casdoorConfig.appName,
            organization: casdoorConfig.orgName,
            username: username,
            password: password,
            type: 'login',
        });

        if (loginResponse.data.status === 'ok') {
            // 登录成功，获取用户信息
            const userData = loginResponse.data.data; // 格式: "org/username"
            const [org, uname] = userData.split('/');

            // 获取完整用户信息
            let userInfo = { username: uname, displayName: uname };
            try {
                const userResponse = await axios.get(
                    `${casdoorConfig.endpoint}/api/get-user?id=${casdoorConfig.orgName}/${uname}`,
                    {
                        headers: {
                            'Authorization': `Basic ${Buffer.from(`${casdoorConfig.clientId}:${casdoorConfig.clientSecret}`).toString('base64')}`
                        }
                    }
                );
                if (userResponse.data.status === 'ok' && userResponse.data.data) {
                    userInfo = userResponse.data.data;
                }
            } catch (e) {
                console.warn('[Casdoor] 获取用户详情失败:', e.message);
            }

            // 生成 access token (使用 OAuth token endpoint)
            let accessToken = null;
            try {
                const tokenResponse = await axios.post(
                    `${casdoorConfig.endpoint}/api/login/oauth/access_token`,
                    new URLSearchParams({
                        grant_type: 'password',
                        client_id: casdoorConfig.clientId,
                        client_secret: casdoorConfig.clientSecret,
                        username: username,
                        password: password,
                        scope: 'read',
                    }),
                    { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
                );
                accessToken = tokenResponse.data.access_token;
            } catch (e) {
                console.warn('[Casdoor] 获取 access token 失败:', e.message);
            }

            return {
                success: true,
                user: {
                    id: userInfo.id || uname,
                    username: userInfo.name || uname,
                    email: userInfo.email || '',
                    displayName: userInfo.displayName || uname,
                    avatar: userInfo.avatar || '',
                    phone: userInfo.phone || '',
                    isForbidden: userInfo.isForbidden || false,
                },
                accessToken: accessToken,
            };
        }

        if (loginResponse.data.status === 'error' && username === 'admin' && casdoorConfig.orgName !== 'built-in') {
            console.log('[Casdoor] Default org login failed for admin, retrying with built-in org...');
            // Retry with built-in organization
            try {
                const retryResponse = await axios.post(`${casdoorConfig.endpoint}/api/login`, {
                    application: casdoorConfig.appName, // Try same app or default? Usually app is tied to org, but let's try just changing org first.
                    organization: 'built-in',
                    username: username,
                    password: password,
                    type: 'login',
                });

                if (retryResponse.data.status === 'ok') {
                    // 登录成功，获取用户信息 (recursive call with override logic would be cleaner, but let's duplicate for safety here to avoid deep recursion issues)
                    console.log('[Casdoor] Admin logged in via built-in fallback.');

                    // Manually construct success response for built-in admin
                    const uname = 'admin';
                    const userInfo = {
                        id: 'built-in/admin',
                        username: 'admin',
                        email: 'admin@example.com',
                        displayName: 'Administrator',
                        avatar: '',
                        isForbidden: false
                    };

                    // We can't easily get the full OAuth token for a different org if the client settings don't match, 
                    // but we can at least allow the backend authentication to pass.
                    // The auth.js route will generate a local JWT anyway.

                    return {
                        success: true,
                        user: userInfo,
                        accessToken: 'fallback-admin-token-placeholder',
                    };
                }
            } catch (retryError) {
                console.warn('[Casdoor] Built-in admin fallback failed:', retryError.message);
            }
        }

        // 登录失败
        return {
            success: false,
            error: loginResponse.data.msg || '用户名或密码错误'
        };
    } catch (error) {
        console.error('[Casdoor] 认证错误:', error.response?.data || error.message);

        if (error.response?.status === 400 || error.response?.data?.msg) {
            return { success: false, error: error.response.data.msg || '用户名或密码错误' };
        }
        return { success: false, error: '认证服务暂时不可用，请稍后重试' };
    }
};

/**
 * 创建用户
 * @param {object} userData 
 * @returns {Promise<{success: boolean, user?: object, error?: string}>}
 */
const createUser = async (userData) => {
    try {
        const user = {
            owner: casdoorConfig.orgName,
            name: userData.username,
            displayName: userData.real_name || userData.username,
            email: userData.email,
            phone: userData.phone || '',
            password: userData.password,
            type: 'normal-user',
        };

        const response = await axios.post(
            `${casdoorConfig.endpoint}/api/add-user`,
            user,
            {
                headers: {
                    'Authorization': `Basic ${Buffer.from(`${casdoorConfig.clientId}:${casdoorConfig.clientSecret}`).toString('base64')}`,
                    'Content-Type': 'application/json',
                }
            }
        );

        if (response.data.status === 'ok') {
            return {
                success: true,
                user: {
                    id: userData.username,
                    username: userData.username,
                    email: userData.email,
                    displayName: userData.real_name || userData.username,
                },
            };
        }

        return { success: false, error: response.data.msg || '创建用户失败' };
    } catch (error) {
        console.error('[Casdoor] 创建用户错误:', error.response?.data || error.message);
        if (error.response?.data?.msg?.includes('already exists')) {
            return { success: false, error: '用户名或邮箱已被使用' };
        }
        return { success: false, error: error.response?.data?.msg || error.message };
    }
};

/**
 * 验证 JWT Token
 * @param {string} token 
 * @returns {{valid: boolean, user?: object}}
 */
const verifyToken = (token) => {
    if (!sdk) {
        initCasdoor();
        if (!sdk) {
            return { valid: false };
        }
    }

    try {
        const userInfo = sdk.parseJwtToken(token);
        if (userInfo && (userInfo.sub || userInfo.name)) {
            return {
                valid: true,
                user: {
                    id: userInfo.sub || userInfo.name,
                    username: userInfo.name,
                    email: userInfo.email || '',
                },
            };
        }
        return { valid: false };
    } catch (error) {
        return { valid: false };
    }
};

/**
 * 获取 Casdoor 登录跳转 URL
 * @param {string} redirectUri 
 * @param {string} state 
 * @returns {string}
 */
const getSigninUrl = (redirectUri, state = 'oa-state') => {
    // 从 redirectUri (形如 http://192.168.1.100/callback) 中提取 hostname
    let hostname = 'localhost';
    try {
        const urlObj = new URL(redirectUri);
        hostname = urlObj.hostname;
    } catch (e) {
        console.warn('[Casdoor] Failed to parse hostname from redirectUri:', redirectUri);
    }

    // 将 Docker 内部服务名 "casdoor" 或默认的 "localhost" 替换为实际访问的 Hostname
    // 这样 192.168.x.x 访问时会跳转到 http://192.168.x.x:8000
    // 确保与浏览器访问地址保持一致
    let endpoint = casdoorConfig.endpoint
        .replace('://casdoor', `://${hostname}`)
        .replace('://localhost', `://${hostname}`);

    return `${endpoint}/login/oauth/authorize?client_id=${casdoorConfig.clientId}&response_type=code&redirect_uri=${encodeURIComponent(redirectUri)}&scope=read&state=${state}`;
};

/**
 * 使用授权码换取 Access Token
 * @param {string} code 
 * @returns {Promise<string>}
 */
const getAccessTokenByCode = async (code) => {
    try {
        const response = await axios.post(
            `${casdoorConfig.endpoint}/api/login/oauth/access_token`,
            new URLSearchParams({
                grant_type: 'authorization_code',
                client_id: casdoorConfig.clientId,
                client_secret: casdoorConfig.clientSecret,
                code: code,
            }),
            { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
        );
        return response.data.access_token;
    } catch (error) {
        console.error('[Casdoor] Code 换取 Token 失败:', error.message);
        return null;
    }
};

/**
 * 通过 Access Token 获取用户信息
 * @param {string} accessToken 
 * @returns {Promise<object>}
 */
const getUserInfoByAccessToken = async (accessToken) => {
    try {
        const response = await axios.get(
            `${casdoorConfig.endpoint}/api/userinfo?accessToken=${accessToken}`
        );
        return response.data;
    } catch (error) {
        // 也可以使用 sdk.parseJwtToken(accessToken) 如果 token 是 JWT
        try {
            if (!sdk) initCasdoor();
            return sdk.parseJwtToken(accessToken);
        } catch (e) {
            console.error('[Casdoor] 获取用户信息失败:', error.message);
            return null;
        }
    }
};

module.exports = {
    initCasdoor,
    authenticateUser,
    createUser,
    verifyToken,
    isEnabled,
    getStatus,
    getSigninUrl,
    getAccessTokenByCode,
    getUserInfoByAccessToken,
    casdoorConfig,
};
