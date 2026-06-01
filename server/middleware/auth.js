const jwt = require('jsonwebtoken');
const { createLogger } = require('../services/logger');

const authLogger = createLogger('Auth');
const JWT_SECRET = process.env.JWT_SECRET || 'obd-dev-jwt-secret-change-me';

// [P0] 检查 JWT_SECRET 是否已配置
if (JWT_SECRET === 'obd-dev-jwt-secret-change-me') {
  authLogger.warn('⚠️ 使用默认 JWT_SECRET，请确保已设置环境变量 JWT_SECRET');
}

// 引入权限服务 (P0: 修复模块顺序问题)
const permissionService = require('../services/permissionService');
const { getSessionTimeout } = require('../services/systemConfig'); // [NEW] For dynamic timeout

/**
 * 权限层级说明：
 * - superadmin: 超级管理员，拥有所有权限，不受限制
 * - admin: 管理员，拥有大部分管理权限，部分敏感操作需要 superadmin
 * - employee/user: 普通用户，只能操作自己的数据
 * 
 * 敏感操作（仅 superadmin）：
 * - 清空分类下所有文档
 * - 批量删除所有用户数据
 * - 系统级配置修改
 * - 用户角色管理
 */

// 验证 JWT Token
function authenticateToken(req, res, next) {
  // [DEBUG-TRACE]
  console.log(`[AUTH-TRACE] Request: ${req.method} ${req.path}`);
  const authHeader = req.headers['authorization'];
  console.log(`[AUTH-TRACE] AuthHeader: ${authHeader ? 'Present' : 'Missing'}`);

  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    authLogger.debug(`No token provided for: ${req.method} ${req.path}`);
    return res.status(401).json({ error: '未提供认证令牌' });
  }

  jwt.verify(token, JWT_SECRET, { clockTolerance: 300 }, async (err, user) => {
    if (err) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({ error: 'Token expired', code: 'TOKEN_EXPIRED' });
      }
      return res.status(401).json({ error: '无效的认证令牌' });
    }
    req.user = user;
    next();
  });
}

// 可选认证（不强制要求登录）
function optionalAuth(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (token) {
    jwt.verify(token, JWT_SECRET, { clockTolerance: 300 }, (err, user) => {
      if (!err) {
        req.user = user;
      }
    });
  }
  next();
}

// 检查是否为超级管理员
function isSuperAdmin(user) {
  return user?.role === 'superadmin';
}

// 检查是否为管理员（包含 admin 和 superadmin）
function isAdmin(user) {
  return user?.role === 'admin' || user?.role === 'superadmin';
}

// 检查用户是否拥有特定权限
function hasPermission(user, permission) {
  // superadmin 拥有所有权限
  if (isSuperAdmin(user)) return true;

  // 获取用户权限（支持从 JWT 解出的 payload 中读取）
  const permissions = user?.permissions || '';
  if (permissions === '*') return true;

  // admin 拥有大部分权限，除非明确排除
  if (user?.role === 'admin') {
    if (permissions.split(',').map(p => p.trim()).includes(permission)) return true;
    // admin 默认拥有非敏感操作权限
    return !permission.startsWith('superadmin:');
  }

  // 普通用户检查 permissions 字段
  return permissions.split(',').map(p => p.trim()).includes(permission);
}

// 验证管理员权限
function requireAdmin(req, res, next) {
  if (!isAdmin(req.user)) {
    return res.status(403).json({ error: '需要管理员权限' });
  }
  next();
}

// 验证超级管理员权限
function requireSuperAdmin(req, res, next) {
  if (!isSuperAdmin(req.user)) {
    return res.status(403).json({ error: '需要超级管理员权限' });
  }
  next();
}

// 生成 JWT Token
// expiresIn: 秒数，默认 7 天
function generateToken(user, expiresInSeconds = 7 * 24 * 3600) {
  const token = jwt.sign(
    {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      permissions: user.permissions || ''
    },
    JWT_SECRET,
    { expiresIn: expiresInSeconds }
  );

  // [DEBUG-V2]
  console.log(`[AUTH-DEBUG] Generated Token. Exp: ${expiresInSeconds}, SecretLen: ${JWT_SECRET.length}`);
  return token;
}

// 中间件: 验证特定权限
function requirePermission(permission) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Auth required' });
    }

    try {
      const hasAccess = await permissionService.checkPermission(req.user.id, permission);
      if (hasAccess) {
        next();
      } else {
        res.status(403).json({ error: `Missing permission: ${permission}` });
      }
    } catch (error) {
      authLogger.error('Permission check failed:', error);
      res.status(500).json({ error: 'Internal Server Error' });
    }
  };
}

module.exports = {
  authenticateToken,
  optionalAuth,
  requireAdmin,
  requireSuperAdmin,
  isAdmin,
  isSuperAdmin,
  hasPermission,
  requirePermission,
  generateToken,
  JWT_SECRET
};
