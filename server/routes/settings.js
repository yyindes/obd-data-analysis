const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../db');
const { authenticateToken, requireAdmin, requirePermission } = require('../middleware/auth');
const { clearCache: clearConfigCache } = require('../services/systemConfig');
const fs = require('fs').promises;
const path = require('path');
const BACKUP_DIR = path.join(__dirname, '../backups');

// Ensure backup dir exists
(async () => {
  try {
    await fs.mkdir(BACKUP_DIR, { recursive: true });
  } catch (e) {
    console.error('Failed to create backup dir:', e);
  }
})();

const router = express.Router();

// ============ 角色管理 ============

// 获取公开配置（无需管理员权限）
router.get('/public-config', async (req, res) => {
  try {
    const { getMaxUploadSize, getCompanyName, getSystemName, getSystemLogo, isRegistrationEnabled, getHiddenMenus } = require('../services/systemConfig');
    res.json({
      max_upload_size: await getMaxUploadSize(),
      company_name: await getCompanyName(),
      system_name: await getSystemName(),
      system_logo: await getSystemLogo(),
      enable_registration: await isRegistrationEnabled(),
      hidden_menus: await getHiddenMenus()
    });
  } catch (error) {
    res.status(500).json({ error: '获取配置失败' });
  }
});



// 获取职位权限预设
router.get('/roles/position-presets', authenticateToken, requireAdmin, async (req, res) => {
  try {
    // 职位权限预设配置
    const positionPresets = [
      {
        position: '工作人员',
        level: 1,
        recommended_role: 'user',
        description: '基础办公权限',
        permissions: 'doc:view,doc:create,schedule:view,schedule:create,task:view,task:create,workflow:apply'
      },
      {
        position: '主管',
        level: 2,
        recommended_role: 'user',
        description: '团队管理权限',
        permissions: 'doc:view,doc:create,doc:edit,schedule:*,task:view,task:create,task:assign,workflow:apply,project:view'
      },
      {
        position: '部长',
        level: 3,
        recommended_role: 'admin',
        description: '部门管理权限',
        permissions: 'doc:*,schedule:*,task:*,workflow:apply,workflow:approve,project:*,hr:employee,hr:attendance,dept:view,data:dashboard'
      },
      {
        position: '副部长',
        level: 3,
        recommended_role: 'admin',
        description: '部门管理权限（副职）',
        permissions: 'doc:*,schedule:*,task:*,workflow:apply,workflow:approve,project:view,project:manage,hr:employee,dept:view'
      },
      {
        position: '副总经理',
        level: 4,
        recommended_role: 'admin',
        description: '分管业务权限',
        permissions: 'doc:*,schedule:*,task:*,workflow:*,project:*,hr:*,finance:budget,finance:report,dept:*,data:*'
      },
      {
        position: '总经理',
        level: 5,
        recommended_role: 'admin',
        description: '全局管理权限',
        permissions: '*'
      },
      {
        position: '董事长',
        level: 5,
        recommended_role: 'admin',
        description: '最高权限',
        permissions: '*'
      }
    ];

    // 获取各职位当前用户数
    const positionCounts = await query(`
      SELECT position, COUNT(*) as count 
      FROM users 
      WHERE position IS NOT NULL AND position != ''
      GROUP BY position
    `);

    const presetsWithCounts = positionPresets.map(preset => {
      const found = positionCounts.find(p => p.position === preset.position);
      return {
        ...preset,
        user_count: found ? parseInt(found.count) : 0
      };
    });

    res.json(presetsWithCounts);
  } catch (error) {
    console.error('Get position presets error:', error);
    res.status(500).json({ error: '获取职位预设失败' });
  }
});


// 创建角色
router.post('/roles', authenticateToken, requirePermission('system:roles'), async (req, res) => {
  try {
    const { name, description, permissions } = req.body;

    if (!name) {
      return res.status(400).json({ error: '角色名称不能为空' });
    }

    // 检查角色是否已存在
    const existing = await queryOne('SELECT id FROM roles WHERE name = $1', [name]);
    if (existing) {
      return res.status(400).json({ error: '角色名称已存在' });
    }

    const roleId = uuidv4();
    await run(
      'INSERT INTO roles (id, name, description, permissions) VALUES ($1, $2, $3, $4)',
      [roleId, name, description || '', permissions || '']
    );

    const role = await queryOne('SELECT * FROM roles WHERE id = $1', [roleId]);
    res.status(201).json(role);
  } catch (error) {
    console.error('Create role error:', error);
    res.status(500).json({ error: '创建角色失败' });
  }
});

// 更新角色
router.put('/roles/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, permissions } = req.body;

    // 检查内置角色
    const role = await queryOne('SELECT * FROM roles WHERE id = $1', [id]);
    if (!role) {
      return res.status(404).json({ error: '角色不存在' });
    }

    if (['admin', 'superadmin', 'user'].includes(role.name) && name !== role.name) {
      return res.status(400).json({ error: '不能修改内置角色名称' });
    }

    await run(
      'UPDATE roles SET name = $1, description = $2, permissions = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $4',
      [name || role.name, description ?? role.description, permissions ?? role.permissions, id]
    );

    const updated = await queryOne('SELECT * FROM roles WHERE id = $1', [id]);
    res.json(updated);
  } catch (error) {
    console.error('Update role error:', error);
    res.status(500).json({ error: '更新角色失败' });
  }
});

// 删除角色
router.delete('/roles/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const role = await queryOne('SELECT * FROM roles WHERE id = $1', [id]);
    if (!role) {
      return res.status(404).json({ error: '角色不存在' });
    }

    // 检查内置角色
    if (['admin', 'superadmin', 'user'].includes(role.name)) {
      return res.status(400).json({ error: '不能删除内置角色' });
    }

    // 检查是否有用户使用此角色
    const userCount = await queryOne('SELECT COUNT(*) as count FROM users WHERE role = $1', [role.name]);
    if (userCount?.count > 0) {
      return res.status(400).json({ error: '该角色下还有用户，无法删除' });
    }

    await run('DELETE FROM roles WHERE id = $1', [id]);
    res.json({ message: '角色已删除' });
  } catch (error) {
    console.error('Delete role error:', error);
    res.status(500).json({ error: '删除角色失败' });
  }
});

// ============ 系统日志 ============

// 获取操作日志
router.get('/logs', authenticateToken, requirePermission('system:logs'), async (req, res) => {
  try {
    const { type, user_id, start_date, end_date, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let whereClause = 'WHERE 1=1';
    const params = [];
    let paramIndex = 1;

    if (type) {
      whereClause += ` AND l.type = $${paramIndex++}`;
      params.push(type);
    }
    if (user_id) {
      whereClause += ` AND l.user_id = $${paramIndex++}`;
      params.push(user_id);
    }
    if (start_date) {
      whereClause += ` AND l.created_at >= $${paramIndex++}`;
      params.push(start_date);
    }
    if (end_date) {
      whereClause += ` AND l.created_at <= $${paramIndex++}`;
      params.push(end_date + ' 23:59:59');
    }

    // 总数
    const countResult = await queryOne(
      `SELECT COUNT(*) as total FROM system_logs l ${whereClause}`,
      params
    );
    const total = countResult?.total || 0;

    // 日志列表
    const logs = await query(`
      SELECT l.*, u.real_name, u.username
      FROM system_logs l
      LEFT JOIN users u ON l.user_id = u.id
      ${whereClause}
      ORDER BY l.created_at DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex}
    `, [...params, parseInt(limit), offset]);

    res.json({
      data: logs,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Get logs error:', error);
    res.status(500).json({ error: '获取日志失败' });
  }
});

// 记录日志（内部使用）
const logAction = async (userId, type, action, details = {}, ip = '') => {
  try {
    await run(
      'INSERT INTO system_logs (id, user_id, type, action, details, ip) VALUES ($1, $2, $3, $4, $5, $6)',
      [uuidv4(), userId, type, action, JSON.stringify(details), ip]
    );
  } catch (error) {
    console.error('Log action error:', error);
  }
};

// 获取日志统计
router.get('/logs/stats', authenticateToken, requirePermission('system:logs'), async (req, res) => {
  try {
    // 今日操作数
    const todayOps = await queryOne(`
      SELECT COUNT(*) as count FROM system_logs 
      WHERE DATE(created_at) = CURRENT_DATE
    `);

    // 登录次数
    const loginCount = await queryOne(`
      SELECT COUNT(*) as count FROM system_logs 
      WHERE type = 'login' AND DATE(created_at) = CURRENT_DATE
    `);

    // 按类型统计
    const byType = await query(`
      SELECT type, COUNT(*) as count 
      FROM system_logs 
      WHERE created_at >= CURRENT_DATE - INTERVAL '7 days'
      GROUP BY type
    `);

    // 最近7天趋势
    const trend = await query(`
      SELECT DATE(created_at) as date, COUNT(*) as count
      FROM system_logs
      WHERE created_at >= CURRENT_DATE - INTERVAL '7 days'
      GROUP BY DATE(created_at)
      ORDER BY date
    `);

    res.json({
      today_operations: todayOps?.count || 0,
      today_logins: loginCount?.count || 0,
      by_type: byType,
      trend
    });
  } catch (error) {
    console.error('Get log stats error:', error);
    res.status(500).json({ error: '获取统计失败' });
  }
});

// 导出日志
router.get('/logs/export', authenticateToken, requirePermission('system:logs'), async (req, res) => {
  try {
    const { type, start_date, end_date, format = 'csv' } = req.query;

    let whereClause = 'WHERE 1=1';
    const params = [];
    let paramIndex = 1;

    if (type) {
      whereClause += ` AND l.type = $${paramIndex++}`;
      params.push(type);
    }
    if (start_date) {
      whereClause += ` AND l.created_at >= $${paramIndex++}`;
      params.push(start_date);
    }
    if (end_date) {
      whereClause += ` AND l.created_at <= $${paramIndex++}`;
      params.push(end_date + ' 23:59:59');
    }

    const logs = await query(`
      SELECT l.id, l.type, l.action, l.details, l.ip, l.created_at, 
             u.username, u.real_name
      FROM system_logs l
      LEFT JOIN users u ON l.user_id = u.id
      ${whereClause}
      ORDER BY l.created_at DESC
      LIMIT 10000
    `, params);

    // 日志类型中文映射
    const typeLabels = {
      login: '登录',
      logout: '登出',
      create: '创建',
      update: '更新',
      delete: '删除',
      view: '查看',
      config: '配置',
      export: '导出',
      user: '用户操作',
      backup: '备份',
      restore: '恢复'
    };

    if (format === 'csv') {
      // 生成CSV
      const headers = ['时间', '类型', '操作', '用户', '详情', 'IP'];
      const rows = logs.map(log => [
        new Date(log.created_at).toLocaleString('zh-CN'),
        typeLabels[log.type] || log.type,
        log.action,
        log.real_name || log.username || '-',
        log.details ? JSON.stringify(log.details).replace(/"/g, '""') : '',
        log.ip || '-'
      ]);

      // BOM for Excel UTF-8
      const BOM = '\uFEFF';
      const csv = BOM + [headers.join(','), ...rows.map(r => r.map(c => `"${c}"`).join(','))].join('\n');

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="system_logs_${new Date().toISOString().slice(0, 10)}.csv"`);
      res.send(csv);
    } else {
      // JSON格式
      res.json({ data: logs, total: logs.length });
    }

    await logAction(req.user.id, 'export', '导出系统日志', { count: logs.length, format });
  } catch (error) {
    console.error('Export logs error:', error);
    res.status(500).json({ error: '导出日志失败' });
  }
});

// ============ 系统配置 ============

// 获取系统配置
router.get('/config', authenticateToken, requirePermission('system:config'), async (req, res) => {
  try {
    const configs = await query('SELECT * FROM system_config ORDER BY category, key');

    // 按类别分组
    const grouped = configs.reduce((acc, config) => {
      if (!acc[config.category]) {
        acc[config.category] = [];
      }
      acc[config.category].push(config);
      return acc;
    }, {});

    res.json(grouped);
  } catch (error) {
    console.error('Get config error:', error);
    res.status(500).json({ error: '获取配置失败' });
  }
});

// 更新配置
router.put('/config/:key', authenticateToken, requirePermission('system:config'), async (req, res) => {
  try {
    const { key } = req.params;
    const { value } = req.body;

    const config = await queryOne('SELECT * FROM system_config WHERE key = $1', [key]);
    if (!config) {
      return res.status(404).json({ error: '配置项不存在' });
    }

    await run(
      'UPDATE system_config SET value = $1, updated_at = CURRENT_TIMESTAMP WHERE key = $2',
      [value, key]
    );

    // 记录日志
    await logAction(req.user.id, 'config', '修改系统配置', { key, value });

    // 清除配置缓存
    clearConfigCache();

    const updated = await queryOne('SELECT * FROM system_config WHERE key = $1', [key]);
    res.json(updated);
  } catch (error) {
    console.error('Update config error:', error);
    res.status(500).json({ error: '更新配置失败' });
  }
});

// 批量更新配置
router.put('/config', authenticateToken, requirePermission('system:config'), async (req, res) => {
  try {
    const configs = req.body; // { key: value, ... }

    for (const [key, value] of Object.entries(configs)) {
      await run(
        'UPDATE system_config SET value = $1, updated_at = CURRENT_TIMESTAMP WHERE key = $2',
        [value, key]
      );
    }

    // 记录日志
    await logAction(req.user.id, 'config', '批量修改系统配置', configs);

    // 清除配置缓存
    clearConfigCache();

    res.json({ message: '配置已更新' });
  } catch (error) {
    console.error('Batch update config error:', error);
    res.status(500).json({ error: '更新配置失败' });
  }
});

// 获取系统信息
router.get('/info', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const userCount = await queryOne('SELECT COUNT(*) as count FROM users');
    const docCount = await queryOne('SELECT COUNT(*) as count FROM documents');
    const taskCount = await queryOne('SELECT COUNT(*) as count FROM tasks');

    res.json({
      version: '1.0.0',
      name: require('../services/systemConfig').getSystemName(),
      users: userCount?.count || 0,
      documents: docCount?.count || 0,
      tasks: taskCount?.count || 0,
      database: process.env.DB_TYPE || 'postgres',
      node_version: process.version,
      uptime: process.uptime()
    });
  } catch (error) {
    console.error('Get system info error:', error);
    res.status(500).json({ error: '获取系统信息失败' });
  }
});

// ============ 用户管理 ============

// 获取用户列表
router.get('/users', authenticateToken, requirePermission('system:users'), async (req, res) => {
  try {
    const { department_id, status, role, search, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let whereClause = "WHERE u.role != 'superadmin'";
    const params = [];
    let paramIndex = 1;

    if (department_id) {
      whereClause += ` AND u.department_id = $${paramIndex++}`;
      params.push(department_id);
    }
    if (status) {
      whereClause += ` AND u.status = $${paramIndex++}`;
      params.push(status);
    }
    if (role) {
      whereClause += ` AND u.role = $${paramIndex++}`;
      params.push(role);
    }
    if (search) {
      whereClause += ` AND (u.username ILIKE $${paramIndex} OR u.real_name ILIKE $${paramIndex} OR u.email ILIKE $${paramIndex})`;
      params.push(`%${search}%`);
      paramIndex++;
    }

    const countResult = await queryOne(
      `SELECT COUNT(*) as total FROM users u ${whereClause}`,
      params
    );
    const total = countResult?.total || 0;

    const users = await query(`
      SELECT u.id, u.username, u.real_name, u.email, u.phone, u.role, u.status, 
             u.position, u.department_id, d.name as department_name, u.created_at,
             u.permissions,
             (SELECT COUNT(*) FROM supervisor_departments WHERE user_id = u.id) as supervised_dept_count,
             (CASE WHEN d.manager_id = u.id THEN true ELSE false END) as is_dept_manager
      FROM users u
      LEFT JOIN departments d ON u.department_id = d.id
      ${whereClause}
      ORDER BY u.created_at DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex}
    `, [...params, parseInt(limit), offset]);

    res.json({ data: users, pagination: { total, page: parseInt(page), limit: parseInt(limit) } });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ error: '获取用户列表失败' });
  }
});

// 更新用户状态
router.put('/users/:id/status', authenticateToken, requirePermission('system:users'), async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['active', 'inactive'].includes(status)) {
      return res.status(400).json({ error: '无效的状态值' });
    }

    await run('UPDATE users SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [status, id]);
    await logAction(req.user.id, 'user', `${status === 'active' ? '启用' : '禁用'}用户`, { user_id: id });

    const user = await queryOne('SELECT id, username, real_name, status FROM users WHERE id = $1', [id]);
    res.json(user);
  } catch (error) {
    console.error('Update user status error:', error);
    res.status(500).json({ error: '更新状态失败' });
  }
});

// 编辑用户信息
router.put('/users/:id', authenticateToken, requirePermission('system:users'), async (req, res) => {
  try {
    const { id } = req.params;
    const { real_name, email, phone, department_id, position, role, permissions } = req.body;

    // 检查用户是否存在
    const user = await queryOne('SELECT * FROM users WHERE id = $1', [id]);
    if (!user) {
      return res.status(404).json({ error: '用户不存在' });
    }

    // 不允许修改超级管理员
    if (user.role === 'superadmin' && req.user.role !== 'superadmin') {
      return res.status(403).json({ error: '无权修改超级管理员' });
    }

    // 构建更新语句
    const updates = [];
    const params = [];
    let paramIndex = 1;

    if (real_name !== undefined) {
      updates.push(`real_name = $${paramIndex++}`);
      params.push(real_name);
    }
    if (email !== undefined) {
      updates.push(`email = $${paramIndex++}`);
      params.push(email);
    }
    if (phone !== undefined) {
      updates.push(`phone = $${paramIndex++}`);
      params.push(phone);
    }
    if (department_id !== undefined) {
      updates.push(`department_id = $${paramIndex++}`);
      params.push(department_id || null);
    }
    if (position !== undefined) {
      updates.push(`position = $${paramIndex++}`);
      params.push(position);
    }
    if (permissions !== undefined) {
      updates.push(`permissions = $${paramIndex++}`);
      params.push(permissions);
    }

    // Auto-sync Role based on Position
    let roleToUpdate = role;

    if (position) {
      const positionToRole = {
        '董事长': 'chairman',
        '总经理': 'gm',
        '副总经理': 'vgm',
        '部长': 'minister',
        '副部长': 'deputy_minister',
        '工作人员': 'user',
        '普通员工': 'user',
        '部门经理': 'manager'
      };
      const suggestedRole = positionToRole[position];

      if (suggestedRole) {
        const currentOrNewRole = roleToUpdate !== undefined ? roleToUpdate : user.role;
        // Don't override if user is/becoming admin/superadmin, or if it is a superadmin account
        if (!['superadmin', 'admin'].includes(currentOrNewRole) && user.role !== 'superadmin') {
          roleToUpdate = suggestedRole;
        }
      }
    }

    if (roleToUpdate !== undefined) {
      // Permission Check:
      if ((roleToUpdate === 'superadmin' || user.role === 'superadmin') && req.user.role !== 'superadmin') {
         if (roleToUpdate !== user.role) {
             return res.status(403).json({ error: '无权修改超级管理员角色' });
         }
      } else {
         updates.push(`role = $${paramIndex++}`);
         params.push(roleToUpdate);
      }
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: '没有可更新的字段' });
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    params.push(id);

    await run(
      `UPDATE users SET ${updates.join(', ')} WHERE id = $${paramIndex}`,
      params
    );

    await logAction(req.user.id, 'user', '编辑用户信息', { user_id: id, changes: req.body });

    const updated = await queryOne(`
      SELECT u.id, u.username, u.real_name, u.email, u.phone, u.role, u.status, 
             u.position, u.department_id, d.name as department_name
      FROM users u
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE u.id = $1
    `, [id]);

    res.json(updated);
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({ error: '更新用户失败' });
  }
});

// 重置用户密码
router.post('/users/:id/reset-password', authenticateToken, requirePermission('system:users'), async (req, res) => {
  try {
    const { id } = req.params;
    const { new_password } = req.body;

    // 检查用户是否存在
    const user = await queryOne('SELECT * FROM users WHERE id = $1', [id]);
    if (!user) {
      return res.status(404).json({ error: '用户不存在' });
    }

    // 不允许重置超级管理员密码（除非是超管自己）
    if (user.role === 'superadmin' && req.user.id !== id) {
      return res.status(403).json({ error: '无权重置超级管理员密码' });
    }

    // 使用传入的密码或默认密码
    const bcrypt = require('bcryptjs');
    const password = new_password || '123456';
    const hashedPassword = await bcrypt.hash(password, 10);

    await run(
      'UPDATE users SET password = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [hashedPassword, id]
    );

    await logAction(req.user.id, 'user', '重置用户密码', { user_id: id, username: user.username });

    res.json({ message: '密码已重置', default_password: new_password ? undefined : '123456' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: '重置密码失败' });
  }
});

// 获取用户分管部门
router.get('/users/:id/supervised-departments', authenticateToken, requirePermission('system:users'), async (req, res) => {
  try {
    const { id } = req.params;

    const departments = await query(`
      SELECT d.id, d.name 
      FROM supervisor_departments sd
      JOIN departments d ON sd.department_id = d.id
      WHERE sd.user_id = $1
    `, [id]);

    res.json({ departments });
  } catch (error) {
    console.error('Get supervised departments error:', error);
    res.status(500).json({ error: '获取分管部门失败' });
  }
});

// 更新用户分管部门
router.put('/users/:id/supervised-departments', authenticateToken, requirePermission('system:users'), async (req, res) => {
  try {
    const { id } = req.params;
    const { department_ids } = req.body;

    // 先删除旧的分管关系
    await run('DELETE FROM supervisor_departments WHERE user_id = $1', [id]);

    // 添加新的分管关系
    if (department_ids && department_ids.length > 0) {
      for (const deptId of department_ids) {
        await run(
          'INSERT INTO supervisor_departments (id, user_id, department_id) VALUES ($1, $2, $3)',
          [uuidv4(), id, deptId]
        );
      }
    }

    await logAction(req.user.id, 'user', '更新分管部门', { user_id: id, department_ids });

    res.json({ message: '分管部门已更新' });
  } catch (error) {
    console.error('Update supervised departments error:', error);
    res.status(500).json({ error: '更新分管部门失败' });
  }
});

// ============ AI配置 ============

// 获取AI配置
router.get('/ai-config', authenticateToken, requirePermission('system:config'), async (req, res) => {
  try {
    const configs = await query("SELECT * FROM system_config WHERE category = 'ai'");
    const result = {};
    configs.forEach(c => { result[c.key] = c.value; });

    // 默认值
    res.json({
      model_name: result.ai_model_name || 'qwen2.5:14b',
      api_base_url: result.ai_api_base_url || 'http://localhost:11434',
      max_tokens: parseInt(result.ai_max_tokens) || 4096,
      temperature: parseFloat(result.ai_temperature) || 0.7,
      rag_enabled: result.ai_rag_enabled !== 'false',
      rag_top_k: parseInt(result.ai_rag_top_k) || 5,
      rag_threshold: parseFloat(result.ai_rag_threshold) || 0.6,
      tools_enabled: result.ai_tools_enabled !== 'false'
    });
  } catch (error) {
    console.error('Get AI config error:', error);
    res.status(500).json({ error: '获取AI配置失败' });
  }
});

// 更新AI配置
router.put('/ai-config', authenticateToken, requirePermission('system:config'), async (req, res) => {
  try {
    const config = req.body;
    const mappings = {
      model_name: 'ai_model_name',
      api_base_url: 'ai_api_base_url',
      max_tokens: 'ai_max_tokens',
      temperature: 'ai_temperature',
      rag_enabled: 'ai_rag_enabled',
      rag_top_k: 'ai_rag_top_k',
      rag_threshold: 'ai_rag_threshold',
      tools_enabled: 'ai_tools_enabled'
    };

    for (const [key, dbKey] of Object.entries(mappings)) {
      if (config[key] !== undefined) {
        const exists = await queryOne("SELECT 1 FROM system_config WHERE key = $1", [dbKey]);
        if (exists) {
          await run('UPDATE system_config SET value = $1, updated_at = CURRENT_TIMESTAMP WHERE key = $2',
            [String(config[key]), dbKey]);
        } else {
          await run('INSERT INTO system_config (id, key, value, category) VALUES ($1, $2, $3, $4)',
            [uuidv4(), dbKey, String(config[key]), 'ai']);
        }
      }
    }

    await logAction(req.user.id, 'config', '更新AI配置', config);
    res.json({ message: 'AI配置已更新' });
  } catch (error) {
    console.error('Update AI config error:', error);
    res.status(500).json({ error: '更新AI配置失败' });
  }
});

// ============ 通知设置 ============

// 获取通知配置
router.get('/notifications-config', authenticateToken, async (req, res) => {
  try {
    // 用户个人通知设置
    const userConfig = await queryOne(
      'SELECT notification_settings FROM users WHERE id = $1',
      [req.user.id]
    );

    const settings = userConfig?.notification_settings ?
      (typeof userConfig.notification_settings === 'string' ?
        JSON.parse(userConfig.notification_settings) : userConfig.notification_settings) : {};

    res.json({
      email_enabled: settings.email_enabled !== false,
      email_digest: settings.email_digest || 'daily',
      push_enabled: settings.push_enabled !== false,
      push_types: settings.push_types || ['task', 'approval', 'announcement'],
      quiet_hours_enabled: settings.quiet_hours_enabled || false,
      quiet_start: settings.quiet_start || '22:00',
      quiet_end: settings.quiet_end || '08:00',
      reminder_before: settings.reminder_before || 30
    });
  } catch (error) {
    console.error('Get notifications config error:', error);
    res.status(500).json({ error: '获取通知设置失败' });
  }
});

// 更新通知配置
router.put('/notifications-config', authenticateToken, async (req, res) => {
  try {
    const settings = req.body;
    await run(
      'UPDATE users SET notification_settings = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [JSON.stringify(settings), req.user.id]
    );
    res.json({ message: '通知设置已更新' });
  } catch (error) {
    console.error('Update notifications config error:', error);
    res.status(500).json({ error: '更新通知设置失败' });
  }
});

// ============ 角色管理 ============

// 预定义角色顺序（用于排序）
const ROLE_ORDER = [
  '系统管理员',
  '董事长',
  '总经理',
  '副总经理',
  '部长',
  '副部长',
  '工作人员'
];

// 获取公开配置（无需管理员权限）
router.get('/public-config', async (req, res) => {
  try {
    const { getMaxUploadSize, getCompanyName, getSystemName, isRegistrationEnabled } = require('../services/systemConfig');
    res.json({
      max_upload_size: await getMaxUploadSize(),
      company_name: await getCompanyName(),
      system_name: await getSystemName(),
      enable_registration: await isRegistrationEnabled()
    });
  } catch (error) {
    res.status(500).json({ error: '获取配置失败' });
  }
});

// 获取所有角色（含职位统计）
router.get('/roles', authenticateToken, requirePermission('system:roles'), async (req, res) => {
  try {
    // 角色名称映射（数据库中文 -> 用户表英文）
    // 角色名称映射（数据库中文 -> 用户表英文）
    const roleNameMap = {
      '系统管理员': ['admin', 'superadmin', '系统管理员'],
      '董事长': ['chairman', '董事长'],
      '总经理': ['gm', '总经理'],
      '副总经理': ['vgm', '副总经理'],
      '部长': ['minister', '部长'],
      '副部长': ['deputy_minister', '副部长'],
      '工作人员': ['user', 'staff', '工作人员'],
      '普通员工': ['user', 'staff', '工作人员', '普通员工'],
      '部门经理': ['manager', 'admin', '部门经理'],
      'admin': ['admin', 'superadmin'],
      'user': ['user']
    };

    // 获取角色基本信息
    const roles = await query(`
      SELECT r.* FROM roles r
    `);

    // 获取所有用户的角色和职位分布
    const userStats = await query(`
      SELECT role, position, COUNT(*) as count 
      FROM users 
      GROUP BY role, position
    `);


    // 获取每个角色下的职位分布
    const positionStats = await query(`
      SELECT role, position, COUNT(*) as count 
      FROM users 
      WHERE position IS NOT NULL AND position != ''
      GROUP BY role, position
      ORDER BY role, count DESC
    `);

    // 将职位统计合并到角色数据
    let rolesWithStats = roles.map(role => {
      // 获取该角色对应的英文role名称列表
      const mappedRoles = roleNameMap[role.name] || [role.name];

      // 计算用户数（匹配多个可能的role值）
      const userCount = userStats
        .filter(u => mappedRoles.includes(u.role))
        .reduce((sum, u) => sum + parseInt(u.count || 0), 0);

      // 获取职位分布（匹配多个可能的role值）
      const positions = positionStats
        .filter(p => mappedRoles.includes(p.role) && p.position)
        .map(p => ({ position: p.position, count: parseInt(p.count) }));

      // 计算权限数量
      let permissionCount = 0;
      if (role.permissions === '*') {
        permissionCount = -1; // 表示全部权限
      } else if (role.permissions) {
        permissionCount = role.permissions.split(',').filter(p => p.trim()).length;
      }

      // DEBUG: Print role status
      const isSystem = role.name.trim() === '系统管理员';
      if (role.name === '普通员工' || role.name === '部门经理') {
        console.log(`[RoleDebug] Role: ${role.name}, is_system: ${isSystem}`);
      }

      return {
        ...role,
        user_count: userCount,
        positions: positions.slice(0, 3), // 最多显示3个主要职位
        position_count: positions.length,
        permission_count: permissionCount,
        // 只有系统管理员是系统保留角色，不可删除
        is_system: isSystem
      };
    });

    // 自定义排序
    rolesWithStats.sort((a, b) => {
      const indexA = ROLE_ORDER.indexOf(a.name);
      const indexB = ROLE_ORDER.indexOf(b.name);

      // 如果都在列表中，按列表顺序
      if (indexA !== -1 && indexB !== -1) return indexA - indexB;
      // 如果A在列表中，A排前
      if (indexA !== -1) return -1;
      // 如果B在列表中，B排前
      if (indexB !== -1) return 1;
      // 都不在列表中，按创建时间
      return new Date(a.created_at) - new Date(b.created_at);
    });

    res.json(rolesWithStats);
  } catch (error) {
    console.error('Get roles error:', error);
    res.status(500).json({ error: '获取角色列表失败' });
  }
});

// 获取职位权限预设
router.get('/roles/position-presets', authenticateToken, requirePermission('system:roles'), async (req, res) => {
  try {
    // 职位权限预设配置 - 按照职位大小排序
    const positionPresets = [
      {
        position: '董事长',
        level: 6,
        recommended_role: 'admin',
        description: '公司最高决策层，拥有除系统核心配置外的所有权限',
        // 几乎所有权限，除了 pure system config (保留 logs 和 users 查看)
        permissions: 'doc:*,schedule:*,task:*,workflow:*,project:*,hr:*,finance:*,dept:*,data:*,system:users,system:logs'
      },
      {
        position: '总经理',
        level: 5,
        recommended_role: 'admin',
        description: '负责公司全面运营管理',
        permissions: 'doc:*,schedule:*,task:*,workflow:*,project:*,hr:*,finance:*,dept:*,data:*,system:users'
      },
      {
        position: '副总经理',
        level: 4,
        recommended_role: 'admin',
        description: '分管公司业务',
        permissions: 'doc:*,schedule:*,task:*,workflow:*,project:*,hr:*,finance:budget,dept:*,data:report,data:dashboard'
      },
      {
        position: '部长',
        level: 3,
        recommended_role: 'admin',
        description: '部门负责人，管理部门事务',
        permissions: 'doc:*,schedule:*,task:*,workflow:*,project:*,hr:attendance,hr:employee,dept:view,data:dashboard'
      },
      {
        position: '副部长',
        level: 2,
        recommended_role: 'user',
        description: '协助部长管理部门',
        permissions: 'doc:*,schedule:*,task:*,workflow:apply,workflow:approve,project:manage,project:view,dept:view'
      },
      {
        position: '工作人员',
        level: 1,
        recommended_role: 'user',
        description: '基础岗位，处理日常事务',
        permissions: 'doc:view,doc:create,schedule:view,schedule:create,task:view,task:create,workflow:apply'
      }
    ];

    // 获取各职位当前用户数
    const positionCounts = await query(`
      SELECT position, COUNT(*) as count 
      FROM users 
      WHERE position IS NOT NULL AND position != ''
      GROUP BY position
    `);

    const presetsWithCounts = positionPresets.map(preset => {
      const found = positionCounts.find(p => p.position === preset.position);
      return {
        ...preset,
        user_count: found ? parseInt(found.count) : 0
      };
    });

    res.json(presetsWithCounts);
  } catch (error) {
    console.error('Get position presets error:', error);
    res.status(500).json({ error: '获取职位预设失败' });
  }
});


// 创建角色
router.post('/roles', authenticateToken, requirePermission('system:roles'), async (req, res) => {
  try {
    const { name, description, permissions } = req.body;

    if (!name) {
      return res.status(400).json({ error: '角色名称不能为空' });
    }

    // 检查角色是否已存在
    const existing = await queryOne('SELECT id FROM roles WHERE name = $1', [name]);
    if (existing) {
      return res.status(400).json({ error: '角色名称已存在' });
    }

    const roleId = uuidv4();
    await run(
      'INSERT INTO roles (id, name, description, permissions) VALUES ($1, $2, $3, $4)',
      [roleId, name, description || '', permissions || '']
    );

    const role = await queryOne('SELECT * FROM roles WHERE id = $1', [roleId]);
    res.status(201).json(role);
  } catch (error) {
    console.error('Create role error:', error);
    res.status(500).json({ error: '创建角色失败' });
  }
});

// 更新角色
router.put('/roles/:id', authenticateToken, requirePermission('system:roles'), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, permissions } = req.body;

    // 检查内置角色
    const role = await queryOne('SELECT * FROM roles WHERE id = $1', [id]);
    if (!role) {
      return res.status(404).json({ error: '角色不存在' });
    }

    // 只有系统管理员不可更名，其他都可以
    if (role.name === '系统管理员' && name !== role.name) {
      return res.status(400).json({ error: '不能修改系统管理员角色名称' });
    }

    await run(
      'UPDATE roles SET name = $1, description = $2, permissions = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $4',
      [name || role.name, description ?? role.description, permissions ?? role.permissions, id]
    );

    const updated = await queryOne('SELECT * FROM roles WHERE id = $1', [id]);
    res.json(updated);
  } catch (error) {
    console.error('Update role error:', error);
    res.status(500).json({ error: '更新角色失败' });
  }
});

// 删除角色
router.delete('/roles/:id', authenticateToken, requirePermission('system:roles'), async (req, res) => {
  try {
    const { id } = req.params;

    const role = await queryOne('SELECT * FROM roles WHERE id = $1', [id]);
    if (!role) {
      return res.status(404).json({ error: '角色不存在' });
    }

    // 检查内置角色 - 只保护系统管理员
    if (role.name === '系统管理员') {
      return res.status(400).json({ error: '不能删除系统管理员角色' });
    }

    // 检查是否有用户使用此角色
    const userCount = await queryOne('SELECT COUNT(*) as count FROM users WHERE role = $1', [role.name]);
    if (userCount?.count > 0) {
      return res.status(400).json({ error: '该角色下还有用户，无法删除' });
    }

    await run('DELETE FROM roles WHERE id = $1', [id]);
    res.json({ message: '角色已删除' });
  } catch (error) {
    console.error('Delete role error:', error);
    res.status(500).json({ error: '删除角色失败' });
  }
});

// ============ 数据管理 ============

// 获取数据统计
router.get('/data-stats', authenticateToken, requirePermission('system:data'), async (req, res) => {
  try {
    const stats = {};
    stats.total_users = (await queryOne("SELECT COUNT(*) as count FROM users WHERE role != 'superadmin'"))?.count || 0;
    stats.total_documents = (await queryOne('SELECT COUNT(*) as count FROM documents'))?.count || 0;
    stats.total_projects = (await queryOne('SELECT COUNT(*) as count FROM projects'))?.count || 0;
    stats.total_tasks = (await queryOne('SELECT COUNT(*) as count FROM tasks'))?.count || 0;

    // 模拟存储统计
    stats.storage_used = '2.3 GB';
    stats.last_backup = new Date().toISOString();

    res.json(stats);
  } catch (error) {
    console.error('Get data stats error:', error);
    res.status(500).json({ error: '获取数据统计失败' });
  }
});

// 获取备份列表
router.get('/backups', authenticateToken, requirePermission('system:data'), async (req, res) => {
  try {
    const files = await fs.readdir(BACKUP_DIR);
    const backups = [];

    for (const file of files) {
      if (!file.endsWith('.json')) continue;

      const stats = await fs.stat(path.join(BACKUP_DIR, file));
      backups.push({
        id: file,
        name: file,
        size: (stats.size / 1024 / 1024).toFixed(2) + ' MB',
        created_at: stats.birthtime.toISOString(),
        status: 'completed'
      });
    }

    // Sort by date desc
    backups.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    res.json({ data: backups });
  } catch (error) {
    console.error('Get backups error:', error);
    res.status(500).json({ error: '获取备份列表失败' });
  }
});

// 创建备份
router.post('/backups', authenticateToken, requirePermission('system:data'), async (req, res) => {
  try {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `backup_${timestamp}.json`;
    const filepath = path.join(BACKUP_DIR, filename);

    // 1. Fetch data from critical tables
    const tables = ['users', 'departments', 'roles', 'documents', 'projects', 'tasks', 'system_config', 'positions', 'attendance', 'finance_records'];
    const backupData = {
      meta: {
        version: '1.0',
        created_at: new Date().toISOString(),
        creator: req.user.username
      },
      data: {}
    };

    for (const table of tables) {
      try {
        // Simple select all. For large tables, this needs streams, but for OA system this is fine.
        const rows = await query(`SELECT * FROM ${table}`);
        backupData.data[table] = rows;
      } catch (e) {
        console.warn(`Skipping table ${table} backup:`, e.message);
      }
    }

    // 2. Write to file
    await fs.writeFile(filepath, JSON.stringify(backupData, null, 2));

    await logAction(req.user.id, 'backup', '创建数据备份', { filename });
    res.json({ message: '备份已创建', backup_id: filename });
  } catch (error) {
    console.error('Create backup error:', error);
    res.status(500).json({ error: '创建备份失败' });
  }
});

// 删除备份
router.delete('/backups/:filename', authenticateToken, requirePermission('system:data'), async (req, res) => {
  try {
    const { filename } = req.params;
    // Path traversal protection
    if (filename.includes('..') || filename.includes('/') || !filename.endsWith('.json')) {
      return res.status(400).json({ error: '无效的文件名' });
    }

    await fs.unlink(path.join(BACKUP_DIR, filename));
    res.json({ message: '备份已删除' });
  } catch (error) {
    console.error('Delete backup error:', error);
    res.status(500).json({ error: '删除备份失败' });
  }
});

// 恢复备份
const multer = require('multer');
const upload = multer({ dest: path.join(__dirname, '../tmp/uploads') });

router.post('/backups/restore', authenticateToken, requirePermission('system:data'), upload.single('file'), async (req, res) => {
  try {
    const filepath = req.file?.path;
    if (!filepath) return res.status(400).json({ error: '请上传备份文件' });

    const fileContent = await fs.readFile(filepath, 'utf8');
    const backup = JSON.parse(fileContent);

    if (!backup.data || !backup.meta) {
      throw new Error('无效的备份文件格式');
    }

    // Start Transaction Logic (simulated with standard queries for now as `run` is atomic per stmt, 
    // real transaction requires db client handling. Assuming single connection or risk accepted for now 
    // as we rely on higher level logic. For robust restore, we'd need db.transaction helper.)
    // Note: Our db/index.js doesn't explicitly expose transaction helper yet. 
    // We will do best effort sequential delete/insert.

    // Order matters for Foreign Keys! 
    // Delete order: Child -> Parent
    // Insert order: Parent -> Child
    // Dependency Graph (Approx):
    // Users -> Depts, Roles, Positions
    // Projects -> Users
    // Tasks -> Projects, Users
    // Docs -> Users

    // Simplest strategy: Disable FK checks? Postgres doesn't easily allow global disable without superuser.
    // Instead, we truncate cascade.

    const tables = Object.keys(backup.data);

    // TRUNCATE CASCADE to clean everything
    // Be careful! This wipes the DB.
    await run('TRUNCATE table users, departments, roles, documents, projects, tasks, system_config, positions, attendance, finance_records RESTART IDENTITY CASCADE');

    // Restore Order: 
    // 1. Roles, Departments, Positions (Independent)
    // 2. Users (Depends on above)
    // 3. Others

    const restoreOrder = ['roles', 'departments', 'positions', 'users', 'system_config', 'projects', 'documents', 'tasks', 'attendance', 'finance_records'];

    for (const table of restoreOrder) {
      const rows = backup.data[table];
      if (!rows || rows.length === 0) continue;

      // Build INSERT query dynamically
      const keys = Object.keys(rows[0]);
      if (keys.length === 0) continue;

      const columns = keys.map(k => `"${k}"`).join(','); // Quote columns for safety

      for (const row of rows) {
        const values = keys.map((_, i) => `$${i + 1}`);
        const params = keys.map(k => {
          const val = row[k];
          // Handle timestamp strings for PG
          if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(val)) {
            return new Date(val); // Convert back to Date object just in case driver needs it, or leave string
          }
          return val;
        });

        await run(
          `INSERT INTO ${table} (${columns}) VALUES (${values.join(',')})`,
          params
        );
      }
    }

    await logAction(req.user.id, 'restore', '恢复数据备份', { version: backup.meta.created_at });

    // Cleanup upload
    await fs.unlink(filepath);

    res.json({ message: '数据恢复成功' });
  } catch (error) {
    console.error('Restore backup error:', error);
    res.status(500).json({ error: '恢复失败: ' + error.message });
  }
});

// ============ AI使用统计 ============

// 获取AI统计数据
router.get('/ai-stats', authenticateToken, requirePermission('system:config'), async (req, res) => {
  try {
    const { range = '7d' } = req.query;
    const days = range === '30d' ? 30 : range === '90d' ? 90 : 7;

    // 基础统计
    const overview = await queryOne(`
      SELECT 
        COUNT(DISTINCT id) as total_conversations,
        COUNT(*) as total_messages,
        COUNT(DISTINCT user_id) as active_users
      FROM ai_conversations
      WHERE created_at >= CURRENT_DATE - INTERVAL '${days} days'
    `);

    // 高频提示词统计 - 从ai_messages表统计用户消息
    const promptStats = await query(`
      SELECT content as text, COUNT(*) as count
      FROM ai_messages
      WHERE role = 'user' AND created_at >= CURRENT_DATE - INTERVAL '${days} days'
      GROUP BY content
      ORDER BY count DESC
      LIMIT 20
    `);

    // 工具使用统计
    const toolStats = await query(`
      SELECT tool_name as name, COUNT(*) as count
      FROM ai_tool_calls
      WHERE created_at >= CURRENT_DATE - INTERVAL '${days} days'
      GROUP BY tool_name
      ORDER BY count DESC
      LIMIT 10
    `);

    // 每日趋势
    const dailyTrend = await query(`
      SELECT DATE(created_at) as date, 
             COUNT(DISTINCT conversation_id) as conversations,
             COUNT(*) as messages
      FROM ai_messages
      WHERE created_at >= CURRENT_DATE - INTERVAL '${days} days'
      GROUP BY DATE(created_at)
      ORDER BY date
    `);

    // 分类提示词
    const categorizePrompt = (text) => {
      if (/日程|安排|会议/.test(text)) return '日程管理';
      if (/周报|报告|汇报/.test(text)) return '报告生成';
      if (/搜索|查询|知识库/.test(text)) return '知识查询';
      if (/任务|待办/.test(text)) return '任务管理';
      if (/分析|统计|数据/.test(text)) return '数据分析';
      if (/项目/.test(text)) return '项目管理';
      if (/邮件/.test(text)) return '内容生成';
      if (/员工|部门/.test(text)) return '组织管理';
      return '其他';
    };

    const toolLabels = {
      get_today_schedules: '获取今日日程',
      search_documents: '搜索知识库',
      get_my_tasks: '获取待办任务',
      generate_weekly_report: '生成周报',
      deep_analyze_report: '周报深度分析',
      get_project_stats: '项目统计',
      create_schedule: '创建日程',
      create_task: '创建任务',
      get_announcements: '获取公告',
      draft_email: '起草邮件'
    };

    res.json({
      overview: {
        total_conversations: parseInt(overview?.total_conversations) || 0,
        total_messages: parseInt(overview?.total_messages) || 0,
        active_users: parseInt(overview?.active_users) || 0,
        avg_messages_per_conversation: overview?.total_conversations > 0
          ? (overview.total_messages / overview.total_conversations) : 0
      },
      top_prompts: promptStats.slice(0, 10).map(p => ({
        text: p.text?.substring(0, 50) || '',
        count: parseInt(p.count),
        category: categorizePrompt(p.text || '')
      })),
      top_tools: toolStats.map(t => ({
        name: t.name,
        label: toolLabels[t.name] || t.name,
        count: parseInt(t.count)
      })),
      daily_trend: dailyTrend.map(d => ({
        date: new Date(d.date).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' }),
        conversations: parseInt(d.conversations),
        messages: parseInt(d.messages)
      }))
    });
  } catch (error) {
    console.error('Get AI stats error:', error);
    // 返回模拟数据
    res.json({
      overview: { total_conversations: 0, total_messages: 0, active_users: 0, avg_messages_per_conversation: 0 },
      top_prompts: [],
      top_tools: [],
      daily_trend: []
    });
  }
});

module.exports = router;
module.exports.logAction = logAction;

// 导出配置服务以供其他模块使用
const { getMaxUploadSize, isRegistrationEnabled, getSessionTimeout } = require('../services/systemConfig');
module.exports.getMaxUploadSize = getMaxUploadSize;
