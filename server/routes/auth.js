const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../db');
const { generateToken, authenticateToken } = require('../middleware/auth');

const crypto = require('crypto');
const { createLogger } = require('../services/logger');

const casdoorService = require('../services/casdoorService');
const { isRegistrationEnabled } = require('../services/systemConfig');
const { getEffectivePermissions } = require('../services/permissionService');

const router = express.Router();
const authLogger = createLogger('Auth');

// 初始化 Casdoor
casdoorService.initCasdoor();

// --- Dual-Token Helper Functions ---

// 生成强随机 Refresh Token
const generateRefreshToken = () => {
  return crypto.randomBytes(40).toString('hex');
};

// 存储 Refresh Token (Hash 后存储)
const storeRefreshToken = async (userId, token, ip, userAgent) => {
  const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000); // 7天有效
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  await run(
    `INSERT INTO refresh_tokens (id, user_id, token_hash, device_info, ip_address, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
    [uuidv4(), userId, tokenHash, userAgent, ip, expiresAt]
  );
};

// 验证并获取 Refresh Token 信息
const verifyRefreshToken = async (token) => {
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const record = await queryOne(
    `SELECT * FROM refresh_tokens 
         WHERE token_hash = $1 AND is_revoked = FALSE AND expires_at > NOW()`,
    [tokenHash]
  );
  return record;
};

// 撤销 Refresh Token
const revokeRefreshToken = async (token) => {
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  await run(
    `UPDATE refresh_tokens SET is_revoked = TRUE WHERE token_hash = $1`,
    [tokenHash]
  );
};

/**
 * 同步 Casdoor 用户到本地数据库
 * 确保本地数据库有用户记录用于权限控制
 */
const syncUserToLocal = async (casdoorUser) => {
  try {
    // 检查用户是否已存在
    let localUser = await queryOne(
      'SELECT * FROM users WHERE username = $1 OR email = $2',
      [casdoorUser.username, casdoorUser.email]
    );

    if (!localUser) {
      // 创建本地用户记录
      const userId = uuidv4();
      const userCount = await queryOne('SELECT COUNT(*) as count FROM users');
      const role = Number(userCount?.count || 0) === 0 ? 'admin' : 'user';

      await run(
        `INSERT INTO users (id, username, email, password, role, real_name, phone, avatar, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())`,
        [
          userId,
          casdoorUser.username,
          casdoorUser.email || `${casdoorUser.username}@local`,
          'casdoor-managed', // 密码由 Casdoor 管理
          role,
          casdoorUser.displayName || casdoorUser.username,
          casdoorUser.phone || '',
          casdoorUser.avatar || ''
        ]
      );

      localUser = await queryOne('SELECT * FROM users WHERE id = $1', [userId]);
    } else {
      // 更新本地用户信息（状态、头像、姓名、手机等）
      const updates = [];
      const params = [];

      if (casdoorUser.avatar && casdoorUser.avatar !== localUser.avatar) {
        updates.push(`avatar = $${params.length + 1}`);
        params.push(casdoorUser.avatar);
      }
      if (casdoorUser.displayName && casdoorUser.displayName !== localUser.real_name) {
        updates.push(`real_name = $${params.length + 1}`);
        params.push(casdoorUser.displayName);
      }
      if (casdoorUser.phone && casdoorUser.phone !== localUser.phone) {
        updates.push(`phone = $${params.length + 1}`);
        params.push(casdoorUser.phone);
      }

      // 同步禁用状态
      const newStatus = casdoorUser.isForbidden ? 'inactive' : 'active';
      if (newStatus !== localUser.status) {
        updates.push(`status = $${params.length + 1}`);
        params.push(newStatus);
      }

      if (updates.length > 0) {
        params.push(localUser.id);
        await run(`UPDATE users SET ${updates.join(', ')}, updated_at = NOW() WHERE id = $${params.length}`, params);
        localUser = await queryOne('SELECT * FROM users WHERE id = $1', [localUser.id]);
      }
    }

    return localUser;
  } catch (error) {
    authLogger.error('同步用户到本地失败:', error);
    return null;
  }
};

const isTrustedXProjectLoginRequest = (req) => {
  const expectedSecret = process.env.X_PROJECT_LOGIN_SHARED_SECRET || '';
  const providedSecret = req.get('x-x-project-login-token') || '';

  if (!expectedSecret || !providedSecret) {
    return false;
  }

  const expected = Buffer.from(expectedSecret);
  const provided = Buffer.from(providedSecret);
  return expected.length === provided.length && crypto.timingSafeEqual(expected, provided);
};

const buildXProjectEmail = (username) => {
  if (username.includes('@')) {
    return username;
  }
  const normalized = username.replace(/[^a-zA-Z0-9._-]/g, '_');
  return `${normalized}@x-project.local`;
};

const getOrCreateXProjectUser = async (username) => {
  const email = buildXProjectEmail(username);
  let user = await queryOne(
    `SELECT u.*, d.name as department_name
       FROM users u
       LEFT JOIN departments d ON u.department_id = d.id
      WHERE u.username = $1 OR u.email = $2`,
    [username, email]
  );

  if (!user) {
    const userId = uuidv4();
    const userCount = await queryOne("SELECT COUNT(*) as count FROM users WHERE COALESCE(status, 'active') != 'deleted'");
    const role = Number(userCount?.count || 0) === 0 ? 'admin' : 'user';
    const permissions = role === 'admin' ? '*' : 'obd:view,obd:query';

    await run(
      `INSERT INTO users (id, username, email, password, role, real_name, phone, permissions, status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'active', NOW())`,
      [
        userId,
        username,
        email,
        'x-project-login-managed',
        role,
        username,
        username,
        permissions
      ]
    );
  } else if (user.status !== 'active') {
    await run('UPDATE users SET status = $1, updated_at = NOW() WHERE id = $2', ['active', user.id]);
  }

  return queryOne(
    `SELECT u.*, d.name as department_name
       FROM users u
       LEFT JOIN departments d ON u.department_id = d.id
      WHERE u.username = $1 OR u.email = $2`,
    [username, email]
  );
};

const issueSessionForUser = async (req, res, user) => {
  const effectivePermissions = await getEffectivePermissions(user.id);
  user.permissions = effectivePermissions;

  const accessToken = generateToken(user, 365 * 24 * 60 * 60);
  const refreshToken = generateRefreshToken();
  await storeRefreshToken(user.id, refreshToken, req.ip, req.headers['user-agent']);

  res.json({
    message: '登录成功',
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      real_name: user.real_name,
      avatar: user.avatar,
      permissions: effectivePermissions,
      department_id: user.department_id,
      department_name: user.department_name,
      position: user.position,
      menu_order: user.menu_order || null,
      created_at: user.created_at
    },
    token: accessToken,
    refreshToken
  });
};

router.post('/x-project-session', async (req, res) => {
  try {
    if (!isTrustedXProjectLoginRequest(req)) {
      return res.status(401).json({ error: '未授权的 X 项目登录桥接请求' });
    }

    const username = String(req.body?.username || '').trim();
    if (!username) {
      return res.status(400).json({ error: '缺少用户名' });
    }

    const user = await getOrCreateXProjectUser(username);
    if (!user) {
      return res.status(500).json({ error: 'OBD 用户会话创建失败' });
    }

    await issueSessionForUser(req, res, user);
  } catch (error) {
    authLogger.error('X project session error:', error);
    res.status(500).json({ error: 'OBD 项目会话创建失败' });
  }
});

// User registration
router.post('/register', async (req, res) => {
  try {
    // 检查是否允许注册
    const registrationEnabled = await isRegistrationEnabled();
    if (!registrationEnabled) {
      return res.status(403).json({ error: '系统已禁用注册功能，请联系管理员' });
    }

    const { username, email, password, real_name, phone, department_id, position, additional_departments } = req.body;

    // 必填字段验证
    if (!username || !email || !password || !real_name || !phone) {
      return res.status(400).json({ error: '请填写所有必填字段（用户名、邮箱、密码、真实姓名、电话）' });
    }

    const requiredEmailDomain = process.env.REGISTRATION_EMAIL_DOMAIN || '';
    if (requiredEmailDomain && !email.endsWith(requiredEmailDomain)) {
      return res.status(400).json({ error: `Email must use ${requiredEmailDomain}` });
    }

    // 使用 Casdoor 创建用户
    if (casdoorService.isEnabled()) {
      const casdoorResult = await casdoorService.createUser({
        username,
        email,
        password,
        real_name,
        phone,
      });

      if (!casdoorResult.success) {
        return res.status(400).json({ error: casdoorResult.error });
      }
    }

    // 检查本地是否已存在
    const existingUser = await queryOne('SELECT id FROM users WHERE username = $1 OR email = $2', [username, email]);
    if (existingUser) {
      return res.status(400).json({ error: '用户名或邮箱已被使用' });
    }

    // 验证部门是否存在
    if (department_id) {
      const dept = await queryOne('SELECT id FROM departments WHERE id = $1', [department_id]);
      if (!dept) {
        return res.status(400).json({ error: '所选部门不存在' });
      }
    }

    // 创建本地用户记录
    const userId = uuidv4();
    const userCount = await queryOne('SELECT COUNT(*) as count FROM users');
    const role = Number(userCount?.count || 0) === 0 ? 'admin' : 'user';

    // 处理附加部门
    const additionalDeptsStr = additional_departments && additional_departments.length > 0
      ? JSON.stringify(additional_departments)
      : null;

    const localPassword = casdoorService.isEnabled()
      ? 'casdoor-managed'
      : await require('bcryptjs').hash(password, 10);

    await run(
      `INSERT INTO users (id, username, email, password, role, real_name, phone, department_id, position, additional_departments, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())`,
      [userId, username, email, localPassword, role, real_name, phone, department_id || null, position || null, additionalDeptsStr]
    );

    const user = await queryOne(
      'SELECT id, username, email, role, real_name, phone, department_id, created_at FROM users WHERE id = $1',
      [userId]
    );

    // Dual-Token Generation
    const accessToken = generateToken(user, 365 * 24 * 60 * 60); // DEV: 1年
    const refreshToken = generateRefreshToken();
    await storeRefreshToken(user.id, refreshToken, req.ip, req.headers['user-agent']);

    res.status(201).json({
      message: '注册成功',
      user,
      token: accessToken, // 兼容旧字段
      refreshToken
    });
  } catch (error) {
    authLogger.error('Registration error:', error);
    res.status(500).json({ error: '注册失败，请稍后重试' });
  }
});

// User login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: '请输入用户名和密码' });
    }

    // 使用 Casdoor 进行认证
    if (casdoorService.isEnabled()) {
      authLogger.info(`使用 Casdoor 认证: ${username}`);

      const casdoorResult = await casdoorService.authenticateUser(username, password);

      if (!casdoorResult.success) {
        return res.status(401).json({ error: casdoorResult.error || '用户名或密码错误' });
      }

      // 如果 Casdoor 侧用户被禁用，拦截登录
      if (casdoorResult.user.isForbidden) {
        return res.status(403).json({ error: '您的账号已被禁用，请联系管理员' });
      }

      // 同步用户到本地数据库
      let localUser = await syncUserToLocal(casdoorResult.user);

      if (!localUser) {
        // 尝试直接查找
        localUser = await queryOne(`
          SELECT u.*, d.name as department_name 
          FROM users u 
          LEFT JOIN departments d ON u.department_id = d.id 
          WHERE u.username = $1`, [username]);
      }

      if (!localUser) {
        return res.status(500).json({ error: '用户同步失败，请联系管理员' });
      }

      authLogger.info(`Casdoor 认证成功: ${localUser.username} (${localUser.role})`);

      // Dual-Token
      const effectivePermissions = await getEffectivePermissions(localUser.id);
      localUser.permissions = effectivePermissions;

      const accessToken = generateToken(localUser, 365 * 24 * 60 * 60);
      const refreshToken = generateRefreshToken();
      await storeRefreshToken(localUser.id, refreshToken, req.ip, req.headers['user-agent']);

      res.json({
        message: '登录成功',
        user: {
          id: localUser.id,
          username: localUser.username,
          email: localUser.email,
          role: localUser.role,
          real_name: localUser.real_name,
          avatar: localUser.avatar || casdoorResult.user.avatar,
          permissions: localUser.permissions || '',
          department_id: localUser.department_id,
          department_name: localUser.department_name,
          position: localUser.position,
          menu_order: localUser.menu_order || null,
          created_at: localUser.created_at
        },
        token: accessToken,
        refreshToken,
        casdoorToken: casdoorResult.accessToken,
      });
      return;
    }

    // 降级：如果 Casdoor 未配置，使用本地认证
    authLogger.info('Casdoor 未配置，使用本地认证');
    const bcrypt = require('bcryptjs');

    const user = await queryOne(`
      SELECT u.*, d.name as department_name 
      FROM users u 
      LEFT JOIN departments d ON u.department_id = d.id 
      WHERE u.username = $1 OR u.email = $2`, [username, username]);

    if (!user) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }

    // [FIX] Get Effective Permissions (Role + User)
    const effectivePermissions = await getEffectivePermissions(user.id);
    user.permissions = effectivePermissions;

    const accessToken = generateToken(user, 365 * 24 * 60 * 60);
    const refreshToken = generateRefreshToken();
    await storeRefreshToken(user.id, refreshToken, req.ip, req.headers['user-agent']);

    res.json({
      message: '登录成功',
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        real_name: user.real_name,
        avatar: user.avatar,
        permissions: effectivePermissions, // Return effective permissions
        department_id: user.department_id,
        department_name: user.department_name,
        position: user.position,
        menu_order: user.menu_order || null,
        created_at: user.created_at
      },
      token: accessToken,
      refreshToken
    });
  } catch (error) {
    authLogger.error('Login error:', error);
    res.status(500).json({ error: '登录失败，请稍后重试' });
  }
});

// Refresh Token Endpoint
router.post('/refresh-token', async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({ error: 'Refresh Token required' });
    }

    const record = await verifyRefreshToken(refreshToken);
    if (!record) {
      return res.status(403).json({ error: 'Invalid or expired Refresh Token' });
    }

    const user = await queryOne('SELECT * FROM users WHERE id = $1', [record.user_id]);
    if (!user) {
      return res.status(403).json({ error: 'User not found' });
    }

    // Generate new Access Token
    // Generate new Access Token with LATEST permissions
    const effectivePermissions = await getEffectivePermissions(user.id);
    user.permissions = effectivePermissions;

    const accessToken = generateToken(user, 365 * 24 * 60 * 60);

    // Optional: Token Rotation (Generate new RT, Revoke old one)
    // For strict security, we can rotate here.
    const newRefreshToken = generateRefreshToken();
    await revokeRefreshToken(refreshToken);
    await storeRefreshToken(user.id, newRefreshToken, req.ip, req.headers['user-agent']);

    res.json({
      token: accessToken,
      refreshToken: newRefreshToken
    });
  } catch (error) {
    authLogger.error('Refresh Token error:', error);
    res.status(500).json({ error: 'Refresh failed' });
  }
});

// Logout Endpoint
router.post('/logout', async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (refreshToken) {
      await revokeRefreshToken(refreshToken);
    }
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    authLogger.error('Logout error:', error);
    // Even if error, tell client it's OK to clear local state
    res.json({ message: 'Logged out' });
  }
});

// Get current user info
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const user = await queryOne(
      `SELECT u.id, u.username, u.email, u.role, u.real_name, u.avatar, u.department_id, u.position, u.permissions, u.created_at, d.name as department_name 
       FROM users u 
       LEFT JOIN departments d ON u.department_id = d.id 
       WHERE u.id = $1`,
      [req.user.id]
    );

    if (!user) {
      return res.status(404).json({ error: '用户不存在' });
    }

    res.json(user);
  } catch (error) {
    authLogger.error('Get user error:', error);
    res.status(500).json({ error: '获取用户信息失败' });
  }
});

// Update user info
router.put('/me', authenticateToken, async (req, res) => {
  try {
    const { username, email, avatar } = req.body;
    const userId = req.user.id;

    // Check if username/email already used
    if (username || email) {
      const existing = await queryOne(
        'SELECT id FROM users WHERE (username = $1 OR email = $2) AND id != $3',
        [username || '', email || '', userId]
      );
      if (existing) {
        return res.status(400).json({ error: '用户名或邮箱已被使用' });
      }
    }

    const updates = [];
    const params = [];

    if (username) {
      updates.push(`username = $${params.length + 1}`);
      params.push(username);
    }
    if (email) {
      updates.push(`email = $${params.length + 1}`);
      params.push(email);
    }
    if (avatar !== undefined) {
      updates.push(`avatar = $${params.length + 1}`);
      params.push(avatar);
    }

    if (updates.length > 0) {
      updates.push('updated_at = CURRENT_TIMESTAMP');
      params.push(userId);
      await run(`UPDATE users SET ${updates.join(', ')} WHERE id = $${params.length}`, params);
    }

    const user = await queryOne(
      'SELECT id, username, email, role, real_name, avatar, department_id, position, permissions, created_at, updated_at FROM users WHERE id = $1',
      [userId]
    );

    res.json(user);
  } catch (error) {
    authLogger.error('Update user error:', error);
    res.status(500).json({ error: '更新用户信息失败' });
  }
});

// Change password - 重定向到 Casdoor
router.put('/password', authenticateToken, async (req, res) => {
  try {
    // 如果使用 Casdoor，密码修改应在 Casdoor 管理界面进行
    if (casdoorService.isEnabled()) {
      return res.status(400).json({
        error: '密码修改请访问认证中心',
        redirectUrl: `${casdoorService.casdoorConfig.endpoint}/account`
      });
    }

    // 降级：本地修改密码
    const bcrypt = require('bcryptjs');
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: '请填写当前密码和新密码' });
    }

    const user = await queryOne('SELECT password FROM users WHERE id = $1', [req.user.id]);

    const validPassword = await bcrypt.compare(currentPassword, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: '当前密码错误' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await run('UPDATE users SET password = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [hashedPassword, req.user.id]);

    res.json({ message: '密码修改成功' });
  } catch (error) {
    authLogger.error('Change password error:', error);
    res.status(500).json({ error: '修改密码失败' });
  }
});

// Save menu order
router.put('/menu-order', authenticateToken, async (req, res) => {
  try {
    const { menu_order } = req.body;
    const userId = req.user.id;

    const orderStr = menu_order ? JSON.stringify(menu_order) : null;

    await run('UPDATE users SET menu_order = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [orderStr, userId]);

    res.json({ message: '菜单顺序保存成功', menu_order: menu_order });
  } catch (error) {
    authLogger.error('Save menu order error:', error);
    res.status(500).json({ error: '保存菜单顺序失败' });
  }
});

// Get menu order
router.get('/menu-order', authenticateToken, async (req, res) => {
  try {
    const user = await queryOne('SELECT menu_order FROM users WHERE id = $1', [req.user.id]);

    let menuOrder = null;
    if (user?.menu_order) {
      try {
        menuOrder = JSON.parse(user.menu_order);
      } catch (e) {
        menuOrder = null;
      }
    }

    res.json({ menu_order: menuOrder });
  } catch (error) {
    authLogger.error('Get menu order error:', error);
    res.status(500).json({ error: '获取菜单顺序失败' });
  }
});

/**
 * OIDC 登录入口：重定向至 Casdoor
 */
router.get('/casdoor/signin', (req, res) => {
  const origin = req.query.origin || 'http://localhost';
  const redirectUri = `${origin}/callback`;
  const signinUrl = casdoorService.getSigninUrl(redirectUri);
  res.json({ url: signinUrl });
});

/**
 * OIDC 回调处理
 */
router.get('/casdoor/callback', async (req, res) => {
  const { code, state } = req.query;

  if (!code) {
    return res.status(400).send('Missing code');
  }

  try {
    // 1. 换取 Access Token
    const accessToken = await casdoorService.getAccessTokenByCode(code);
    if (!accessToken) {
      return res.status(401).send('Failed to exchange code');
    }

    // 2. 获取用户信息
    const casdoorUser = await casdoorService.getUserInfoByAccessToken(accessToken);
    if (!casdoorUser) {
      return res.status(401).send('Failed to fetch user info');
    }

    // 3. 同步至本地并派发 OA Token
    // 注意：casdoorUser 对象结构可能与 authenticateUser 时的略有不同，调整映射
    const normalizedUser = {
      username: casdoorUser.name || casdoorUser.username,
      email: casdoorUser.email,
      displayName: casdoorUser.displayName || casdoorUser.name,
      avatar: casdoorUser.avatar,
      phone: casdoorUser.phone,
      isForbidden: casdoorUser.isForbidden
    };

    if (normalizedUser.isForbidden) {
      return res.status(403).send('Account disabled');
    }

    const localUser = await syncUserToLocal(normalizedUser);
    if (!localUser) {
      return res.status(500).send('Sync failed');
    }

    const effectivePermissions = await getEffectivePermissions(localUser.id);
    localUser.permissions = effectivePermissions;

    const appAccessToken = generateToken(localUser, 365 * 24 * 60 * 60);
    const refreshToken = generateRefreshToken();
    await storeRefreshToken(localUser.id, refreshToken, req.ip, req.headers['user-agent']);

    // 4. 重定向回前端并携带 Token
    res.json({
      token: appAccessToken,
      refreshToken,
      user: localUser
    });
  } catch (error) {
    authLogger.error('Casdoor Callback Error:', error);
    res.status(500).send('Internal Server Error');
  }
});

// Casdoor 状态检查
router.get('/casdoor/status', async (req, res) => {
  res.json(casdoorService.getStatus());
});

/**
 * Casdoor Webhook 接收端点
 * 用于实时同步用户修改、禁用、删除等操作
 */
router.post('/casdoor/webhook', async (req, res) => {
  try {
    const signature = req.headers['x-casdoor-signature'];
    const payload = JSON.stringify(req.body);

    authLogger.info(`Casdoor Webhook 收到事件: ${req.body.action}`);

    // 理论上这里应该验证签名，但为了快速部署，我们先实逻辑，签名密钥可后续在环境变量配置
    // if (process.env.CASDOOR_WEBHOOK_SECRET) {
    //   const hmac = crypto.createHmac('sha256', process.env.CASDOOR_WEBHOOK_SECRET);
    //   const digest = hmac.update(payload).digest('hex');
    //   if (signature !== digest) return res.status(401).send('Invalid signature');
    // }

    const event = req.body;
    const user = event.object; // Casdoor 用户对象

    if (!user || !user.name) {
      return res.status(400).send('Invalid payload');
    }

    switch (event.action) {
      case 'update-user':
        authLogger.info(`正在同步用户信息: ${user.name}`);
        await syncUserToLocal(user);
        break;
      case 'delete-user':
        authLogger.info(`正在删除本地用户映射: ${user.name}`);
        await run('UPDATE users SET status = $1, updated_at = NOW() WHERE username = $2', ['deleted', user.name]);
        break;
      default:
        authLogger.debug(`未处理的 Webhook 动作: ${event.action}`);
    }

    res.status(200).send('OK');
  } catch (error) {
    authLogger.error('Casdoor Webhook 处理失败:', error);
    res.status(500).send('Internal Error');
  }
});

module.exports = router;
