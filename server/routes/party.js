const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../db');
const { authenticateToken } = require('../middleware/auth');

// ==================== 党员管理 ====================

// 获取党员列表
router.get('/members', authenticateToken, async (req, res) => {
  try {
    const { department_id, status, keyword, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    // DATA SCOPING
    const { getAccessibleScope, SCOPE_ALL, SCOPE_DEPARTMENT } = require('../services/permissionService');
    const scope = await getAccessibleScope(req.user.id, 'party');

    let whereClause = '1=1';
    const params = [];

    // Apply Scope
    if (scope.type !== SCOPE_ALL) {
      if (scope.type === SCOPE_DEPARTMENT && scope.ids && scope.ids.length > 0) {
        if (department_id) {
          if (!scope.ids.includes(department_id)) {
            whereClause += ` AND u.department_id = -1`;
          } else {
            whereClause += ` AND u.department_id = $${params.length + 1}`;
            params.push(department_id);
          }
        } else {
          const placeholders = scope.ids.map((_, i) => `$${params.length + i + 1}`).join(',');
          whereClause += ` AND (u.department_id IN (${placeholders}) OR u.id = $${params.length + scope.ids.length + 1})`;
          params.push(...scope.ids, req.user.id);
        }
      } else {
        whereClause += ` AND u.id = $${params.length + 1}`;
        params.push(req.user.id);
      }
    } else {
      if (department_id) {
        whereClause += ` AND u.department_id = $${params.length + 1}`;
        params.push(department_id);
      }
    }

    if (status) {
      whereClause += ` AND pm.status = $${params.length + 1}`;
      params.push(status);
    }

    if (keyword) {
      const pIdx = params.length + 1;
      whereClause += ` AND (u.real_name LIKE $${pIdx} OR pm.party_branch LIKE $${pIdx})`;
      params.push(`%${keyword}%`);
    }

    const countSql = `
      SELECT COUNT(*) as total 
      FROM party_members pm 
      LEFT JOIN users u ON pm.user_id = u.id 
      WHERE ${whereClause}
    `;

    const listSql = `
      SELECT 
        pm.*,
        u.real_name, u.phone, u.email, u.avatar,
        d.name as department_name
      FROM party_members pm
      LEFT JOIN users u ON pm.user_id = u.id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE ${whereClause}
      ORDER BY pm.join_date DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const countResult = await queryOne(countSql, params);
    const total = parseInt(countResult.total);
    const members = await query(listSql, [...params, parseInt(limit), offset]);

    res.json({
      success: true,
      data: { items: members, total, page: parseInt(page), limit: parseInt(limit), totalPages: Math.ceil(total / limit) }
    });
  } catch (error) {
    console.error('Get party members error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ... (details, create/update skipped) ...

// ==================== 党费管理 ====================

// 获取党费记录
router.get('/dues', authenticateToken, async (req, res) => {
  try {
    const { member_id, year, month, status, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    // DATA SCOPING
    const { getAccessibleScope, SCOPE_ALL, SCOPE_DEPARTMENT } = require('../services/permissionService');
    const scope = await getAccessibleScope(req.user.id, 'party');

    let whereClause = '1=1';
    const params = [];

    // Apply Scope
    if (scope.type !== SCOPE_ALL) {
      if (scope.type === SCOPE_DEPARTMENT && scope.ids && scope.ids.length > 0) {
        const placeholders = scope.ids.map((_, i) => `$${params.length + i + 1}`).join(',');
        whereClause += ` AND (u.department_id IN (${placeholders}) OR u.id = $${params.length + scope.ids.length + 1})`;
        params.push(...scope.ids, req.user.id);
      } else {
        whereClause += ` AND u.id = $${params.length + 1}`;
        params.push(req.user.id);
      }
    }

    if (member_id) {
      whereClause += ` AND pd.member_id = $${params.length + 1}`;
      params.push(member_id);
    }
    if (year) {
      whereClause += ` AND pd.year = $${params.length + 1}`;
      params.push(parseInt(year));
    }
    if (month) {
      whereClause += ` AND pd.month = $${params.length + 1}`;
      params.push(parseInt(month));
    }
    if (status) {
      whereClause += ` AND pd.status = $${params.length + 1}`;
      params.push(status);
    }

    const sql = `
      SELECT pd.*, u.real_name, pm.party_branch
      FROM party_dues pd
      LEFT JOIN party_members pm ON pd.member_id = pm.id
      LEFT JOIN users u ON pm.user_id = u.id
      WHERE ${whereClause}
      ORDER BY pd.year DESC, pd.month DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const records = await query(sql, [...params, parseInt(limit), offset]);

    res.json({ success: true, data: records });
  } catch (error) {
    console.error('Get party dues error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 缴纳党费
router.post('/dues', authenticateToken, async (req, res) => {
  try {
    const { member_id, year, month, amount } = req.body;

    const id = uuidv4();
    const sql = `
      INSERT INTO party_dues (id, member_id, year, month, amount, status, pay_date, created_at)
      VALUES ($1, $2, $3, $4, $5, 'paid', NOW(), NOW())
    `;

    await run(sql, [id, member_id, year, month, amount]);

    res.json({ success: true, message: '党费缴纳成功', data: { id } });
  } catch (error) {
    console.error('Pay party dues error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== 组织生活 ====================

// 获取活动列表
router.get('/activities', authenticateToken, async (req, res) => {
  try {
    const { type, status, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = '1=1';
    const params = [];

    if (type) {
      whereClause += ` AND type = $${params.length + 1}`;
      params.push(type);
    }
    if (status) {
      whereClause += ` AND status = $${params.length + 1}`;
      params.push(status);
    }

    const sql = `
      SELECT pa.*, u.real_name as organizer_name
      FROM party_activities pa
      LEFT JOIN users u ON pa.organizer_id = u.id
      WHERE ${whereClause}
      ORDER BY pa.activity_date DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const activities = await query(sql, [...params, parseInt(limit), offset]);

    res.json({ success: true, data: activities });
  } catch (error) {
    console.error('Get party activities error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 创建活动
router.post('/activities', authenticateToken, async (req, res) => {
  try {
    const { title, type, activity_date, location, content, participants } = req.body;

    const id = uuidv4();
    const sql = `
      INSERT INTO party_activities (id, title, type, activity_date, location, content, organizer_id, participant_count, status, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'planned', NOW())
    `;

    await run(sql, [id, title, type, activity_date, location, content, req.user.id, participants?.length || 0]);

    res.json({ success: true, message: '活动已创建', data: { id } });
  } catch (error) {
    console.error('Create party activity error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== 党建学习 ====================

// 获取学习资料列表
router.get('/learning', authenticateToken, async (req, res) => {
  try {
    const { category, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = '1=1';
    const params = [];

    if (category) {
      whereClause += ` AND category = $${params.length + 1}`;
      params.push(category);
    }

    const sql = `
      SELECT * FROM party_learning
      WHERE ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const materials = await query(sql, [...params, parseInt(limit), offset]);

    res.json({ success: true, data: materials });
  } catch (error) {
    console.error('Get party learning error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 创建学习资料
router.post('/learning', authenticateToken, async (req, res) => {
  try {
    const { title, category, content, attachment_url, is_required } = req.body;

    const id = uuidv4();
    const sql = `
      INSERT INTO party_learning (id, title, category, content, attachment_url, is_required, created_by, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
    `;

    await run(sql, [id, title, category, content, attachment_url || null, is_required ? 1 : 0, req.user.id]);

    res.json({ success: true, message: '学习资料已创建', data: { id } });
  } catch (error) {
    console.error('Create party learning error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== AI分析 ====================

// 党建工作AI分析
router.get('/ai/analysis', authenticateToken, async (req, res) => {
  try {

    const memberCount = await queryOne('SELECT COUNT(*) as total, SUM(CASE WHEN status = \'active\' THEN 1 ELSE 0 END) as active FROM party_members');

    const duesStats = await queryOne(`
        SELECT COUNT(*) as total, SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END) as paid
        FROM party_dues WHERE year = EXTRACT(YEAR FROM NOW())
      `);

    const activityStats = await queryOne(`
        SELECT COUNT(*) as total FROM party_activities WHERE activity_date >= NOW() - INTERVAL '90 days'
      `);

    // AI分析建议
    const analysis = {
      summary: {
        total_members: memberCount?.total || 0,
        active_members: memberCount?.active || 0,
        dues_paid_rate: duesStats?.total > 0 ? ((duesStats?.paid || 0) / duesStats.total * 100).toFixed(1) : 0,
        recent_activities: activityStats?.total || 0
      },
      insights: [
        { type: 'info', title: '党员管理', content: `当前共有${memberCount?.total || 0}名党员，活跃党员${memberCount?.active || 0}人` },
        { type: duesStats?.paid < duesStats?.total ? 'warning' : 'success', title: '党费缴纳', content: duesStats?.paid < duesStats?.total ? `本年度有${(duesStats?.total || 0) - (duesStats?.paid || 0)}笔党费待缴纳` : '党费缴纳情况良好' },
        { type: activityStats?.total < 3 ? 'warning' : 'success', title: '组织生活', content: activityStats?.total < 3 ? '近3个月组织活动较少，建议增加组织生活频率' : `近3个月已开展${activityStats?.total}次组织活动` }
      ],
      recommendations: [
        '建议每月组织至少1次主题党日活动',
        '提醒党员按时缴纳党费，保持100%缴纳率',
        '加强理论学习，定期开展党课培训'
      ]
    };

    res.json({ success: true, data: analysis });
  } catch (error) {
    console.error('Party AI analysis error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
