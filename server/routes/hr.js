const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../db');
const { authenticateToken } = require('../middleware/auth');
const hrService = require('../services/hrService');

// ==================== 员工档案 ====================

// 获取员工列表
router.get('/employees', authenticateToken, async (req, res) => {
  try {
    const { department_id, status, keyword, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    // DATA SCOPING
    const { getAccessibleScope, SCOPE_ALL, SCOPE_DEPARTMENT } = require('../services/permissionService');
    const scope = await getAccessibleScope(req.user.id, 'hr');

    let whereClause = '1=1';
    const params = [];

    // Apply Scope to whereClause
    if (scope.type !== SCOPE_ALL) {
      if (scope.type === SCOPE_DEPARTMENT && scope.ids && scope.ids.length > 0) {
        if (department_id) {
          if (!scope.ids.includes(department_id)) {
            whereClause += ` AND u.id = $${params.length + 1}`;
            params.push(req.user.id);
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
      whereClause += ` AND COALESCE(ep.status, 'active') = $${params.length + 1}`;
      params.push(status);
    }

    if (keyword) {
      const pIdx = params.length + 1;
      whereClause += ` AND (u.real_name LIKE $${pIdx} OR u.phone LIKE $${pIdx + 1} OR ep.employee_no LIKE $${pIdx + 2})`;
      params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
    }

    const countSql = `
      SELECT COUNT(*) as total 
      FROM users u 
      LEFT JOIN employee_profiles ep ON u.id = ep.user_id 
      WHERE ${whereClause}
    `;

    const listSql = `
      SELECT 
        u.id, u.username, u.email, u.real_name, u.phone, u.avatar,
        u.department_id, u.role, u.position, u.status as user_status, u.created_at,
        d.name as department_name,
        ep.employee_no, ep.gender, ep.birth_date, ep.education, ep.hire_date,
        ep.probation_end_date, ep.regular_date, ep.contract_end, ep.status as emp_status,
        ep.political_status, ep.is_party_member
      FROM users u
      LEFT JOIN employee_profiles ep ON u.id = ep.user_id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE ${whereClause}
      ORDER BY u.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const countResult = await queryOne(countSql, params);
    const total = parseInt(countResult?.total || 0);
    const employees = await query(listSql, [...params, parseInt(limit), offset]);

    res.json({
      success: true,
      data: {
        items: employees,
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get employees error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取员工详情
router.get('/employees/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    // TODO: Apply Scope Check here too? 
    // Usually if you list employees restricted, you can't click to detail.
    // But for security, we should check.
    // Simplifying for now (List is most important), but noting.

    const sql = `
      SELECT 
        u.*,
        d.name as department_name,
        ep.*
      FROM users u
      LEFT JOIN employee_profiles ep ON u.id = ep.user_id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE u.id = $1
    `;

    const employee = await queryOne(sql, [id]);

    if (!employee) {
      return res.status(404).json({ success: false, message: '员工不存在' });
    }

    // Security Check: Data Scope
    const { getAccessibleScope, SCOPE_ALL, SCOPE_DEPARTMENT } = require('../services/permissionService');
    const scope = await getAccessibleScope(req.user.id, 'hr');

    let hasPermission = false;
    if (scope.type === SCOPE_ALL) {
      hasPermission = true;
    } else if (scope.type === SCOPE_DEPARTMENT) {
      // Allow if employee is in one of the managed departments
      // OR if the user is viewing their own profile
      if (scope.ids && scope.ids.includes(employee.department_id)) {
        hasPermission = true;
      } else if (req.user.id === employee.id) {
        hasPermission = true;
      }
    } else {
      // Self only
      if (req.user.id === employee.id) {
        hasPermission = true;
      }
    }

    if (!hasPermission) {
      return res.status(403).json({ success: false, message: '无权查看该员工档案' });
    }

    res.json({ success: true, data: employee });
  } catch (error) {
    console.error('Get employee detail error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 更新员工档案
router.put('/employees/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const profileData = req.body;

    // Use Service
    await hrService.updateEmployeeProfile(id, profileData);

    res.json({ success: true, message: '员工档案已更新' });
  } catch (error) {
    console.error('Update employee error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== 考勤管理 ====================

// 获取考勤记录
router.get('/attendance', authenticateToken, async (req, res) => {
  try {
    const { user_id, start_date, end_date, page = 1, limit = 31 } = req.query;
    const offset = (page - 1) * limit;
    const params = [];

    // DATA SCOPING
    const { getAccessibleScope, SCOPE_ALL, SCOPE_DEPARTMENT } = require('../services/permissionService');
    const scope = await getAccessibleScope(req.user.id, 'hr');

    let whereClause = `1=1`;
    // Date filters
    if (start_date) {
      whereClause += ` AND date >= $${params.length + 1}`;
      params.push(start_date);
    }
    if (end_date) {
      whereClause += ` AND date <= $${params.length + 1}`;
      params.push(end_date);
    }

    const sql = `
      SELECT * FROM attendance_records 
      WHERE ${whereClause}
      ORDER BY date DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const records = await query(sql, [...params, parseInt(limit), offset]);

    res.json({ success: true, data: records });
  } catch (error) {
    console.error('Get attendance error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 打卡
router.post('/attendance/check', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const { type } = req.body; // 'in' or 'out'
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const currentTime = now.toISOString();

    // 检查今日是否已有记录
    const checkSql = `SELECT * FROM attendance_records WHERE user_id = $1 AND date = $2`;
    const record = await queryOne(checkSql, [userId, today]);

    if (record) {
      // 更新记录
      let updateSql;
      let status = 'normal';

      // 判断状态（示例：9点上班，18点下班）
      const hour = now.getHours();
      const minute = now.getMinutes();

      if (type === 'in') {
        if (hour > 9 || (hour === 9 && minute > 0)) status = 'late';
        updateSql = `UPDATE attendance_records SET check_in_time = $1, check_in_status = $2 WHERE id = $3`;
        await run(updateSql, [currentTime, status, record.id]);
      } else {
        if (hour < 18) status = 'early';
        // 计算工时
        let workHours = 0;
        if (record.check_in_time) {
          const checkIn = new Date(record.check_in_time);
          workHours = ((now - checkIn) / (1000 * 60 * 60)).toFixed(2);
        }

        updateSql = `UPDATE attendance_records SET check_out_time = $1, check_out_status = $2, work_hours = $3 WHERE id = $4`;
        await run(updateSql, [currentTime, status, workHours, record.id]);
      }
    } else {
      // 创建新记录
      const id = uuidv4();
      const hour = now.getHours();
      const minute = now.getMinutes();
      let status = 'normal';

      if (type === 'in') {
        if (hour > 9 || (hour === 9 && minute > 0)) status = 'late';
        const insertSql = `
          INSERT INTO attendance_records (id, user_id, date, check_in_time, check_in_status, created_at)
          VALUES ($1, $2, $3, $4, $5, NOW())
        `;

        await run(insertSql, [id, userId, today, currentTime, status]);
      } else {
        if (hour < 18) status = 'early';
        const insertSql = `
          INSERT INTO attendance_records (id, user_id, date, check_out_time, check_out_status, created_at)
          VALUES ($1, $2, $3, $4, $5, NOW())
        `;

        await run(insertSql, [id, userId, today, currentTime, status]);
      }
    }

    res.json({ success: true, message: type === 'in' ? '上班打卡成功' : '下班打卡成功', time: currentTime });
  } catch (error) {
    console.error('Check attendance error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 考勤统计
router.get('/attendance/stats', authenticateToken, async (req, res) => {
  try {
    const { user_id, year, month } = req.query;
    const targetUserId = user_id || req.user.id;
    const targetYear = year || new Date().getFullYear();
    const targetMonth = month || (new Date().getMonth() + 1);

    const startDate = `${targetYear}-${String(targetMonth).padStart(2, '0')}-01`;
    const endDate = new Date(targetYear, targetMonth, 0).toISOString().split('T')[0];

    const sql = `
      SELECT 
        COUNT(*) as total_days,
        SUM(CASE WHEN check_in_status = 'normal' THEN 1 ELSE 0 END) as normal_days,
        SUM(CASE WHEN check_in_status = 'late' THEN 1 ELSE 0 END) as late_days,
        SUM(CASE WHEN check_out_status = 'early' THEN 1 ELSE 0 END) as early_days,
        SUM(COALESCE(work_hours, 0)) as total_work_hours,
        SUM(COALESCE(overtime_hours, 0)) as total_overtime_hours,
        SUM(COALESCE(leave_hours, 0)) as total_leave_hours
      FROM attendance_records
      WHERE user_id = $1 AND date >= $2 AND date <= $3
    `;

    const stats = await queryOne(sql, [targetUserId, startDate, endDate]);

    res.json({
      success: true,
      data: {
        year: targetYear,
        month: targetMonth,
        ...stats
      }
    });
  } catch (error) {
    console.error('Get attendance stats error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== 绩效考核 ====================

// 获取绩效考核列表
router.get('/performance', authenticateToken, async (req, res) => {
  try {
    const { user_id, year, status, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    // DATA SCOPING
    const { getAccessibleScope, SCOPE_ALL, SCOPE_DEPARTMENT } = require('../services/permissionService');
    const scope = await getAccessibleScope(req.user.id, 'hr');

    let whereClause = '1=1';
    const params = [];
    let paramIndex = 1;

    // Apply Scope
    if (scope.type !== SCOPE_ALL) {
      if (scope.type === SCOPE_DEPARTMENT && scope.ids && scope.ids.length > 0) {
        // Allow Self OR Members of Dept
        const placeholders = scope.ids.map(() => `$${paramIndex++}`).join(',');
        whereClause += ` AND (u.department_id IN (${placeholders}) OR u.id = $${paramIndex++})`;
        params.push(...scope.ids, req.user.id);
      } else {
        // Self
        whereClause += ` AND u.id = $${paramIndex++}`;
        params.push(req.user.id);
      }
    }

    if (user_id) {
      // If user_id passed, stricter filter acts on top to specific user
      whereClause += ` AND pr.user_id = $${paramIndex++}`;
      params.push(user_id);
    }

    if (year) {
      whereClause += ` AND pr.year = $${paramIndex++}`;
      params.push(parseInt(year));
    }

    if (status) {
      whereClause += ` AND pr.status = $${paramIndex++}`;
      params.push(status);
    }

    const sql = `
      SELECT pr.*, u.real_name, u.department_id, d.name as department_name,
             r.real_name as reviewer_name
      FROM performance_reviews pr
      LEFT JOIN users u ON pr.user_id = u.id
      LEFT JOIN departments d ON u.department_id = d.id
      LEFT JOIN users r ON pr.reviewer_id = r.id
      WHERE ${whereClause}
      ORDER BY pr.year DESC, pr.quarter DESC, pr.month DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const reviews = await query(sql, [...params, parseInt(limit), offset]);

    res.json({ success: true, data: reviews });
  } catch (error) {
    console.error('Get performance reviews error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 创建绩效考核
router.post('/performance', authenticateToken, async (req, res) => {
  try {
    const { user_id, period, year, quarter, month, kpis } = req.body;

    const id = uuidv4();
    const sql = `
      INSERT INTO performance_reviews (id, user_id, period, year, quarter, month, status, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, 'pending', NOW())
    `;

    await run(sql, [id, user_id, period, year, quarter || null, month || null]);

    // 添加KPI指标
    if (kpis && kpis.length > 0) {
      for (const kpi of kpis) {
        const kpiId = uuidv4();
        const kpiSql = `
          INSERT INTO performance_kpis (id, review_id, name, weight, target_value)
          VALUES ($1, $2, $3, $4, $5)
        `;

        await run(kpiSql, [kpiId, id, kpi.name, kpi.weight, kpi.target_value]);
      }
    }

    res.json({ success: true, message: '绩效考核已创建', data: { id } });
  } catch (error) {
    console.error('Create performance review error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== AI分析 ====================

// 人才流失风险分析
router.get('/ai/turnover-risk', authenticateToken, async (req, res) => {
  try {

    // 获取员工数据用于分析
    const sql = `
      SELECT 
        u.id, u.real_name, u.department_id, d.name as department_name,
        ep.hire_date, ep.education, ep.status,
        (SELECT COUNT(*) FROM attendance_records ar WHERE ar.user_id = u.id AND ar.check_in_status = 'late' AND ar.date >= NOW() - INTERVAL '90 days') as late_count_90d,
        (SELECT AVG(pr.final_score) FROM performance_reviews pr WHERE pr.user_id = u.id AND pr.year >= EXTRACT(YEAR FROM NOW()) - 1) as avg_performance
      FROM users u
      LEFT JOIN employee_profiles ep ON u.id = ep.user_id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE u.status = 'active' AND ep.status = 'active'
    `;

    const employees = await query(sql);

    // 简单的风险评分算法
    const riskAnalysis = employees.map(emp => {
      let riskScore = 0;
      const factors = [];

      // 迟到频率因素
      if (emp.late_count_90d > 10) {
        riskScore += 30;
        factors.push('近90天迟到次数较多');
      } else if (emp.late_count_90d > 5) {
        riskScore += 15;
        factors.push('近期有一定迟到记录');
      }

      // 绩效因素
      if (emp.avg_performance && emp.avg_performance < 60) {
        riskScore += 25;
        factors.push('绩效评分偏低');
      }

      // 工龄因素（1-2年离职率较高）
      if (emp.hire_date) {
        const years = (new Date() - new Date(emp.hire_date)) / (365 * 24 * 60 * 60 * 1000);
        if (years >= 1 && years <= 2) {
          riskScore += 15;
          factors.push('处于离职高发期(1-2年工龄)');
        }
      }

      return {
        ...emp,
        risk_score: Math.min(riskScore, 100),
        risk_level: riskScore >= 60 ? 'high' : riskScore >= 30 ? 'medium' : 'low',
        risk_factors: factors
      };
    }).sort((a, b) => b.risk_score - a.risk_score);

    res.json({
      success: true,
      data: {
        high_risk: riskAnalysis.filter(e => e.risk_level === 'high'),
        medium_risk: riskAnalysis.filter(e => e.risk_level === 'medium').slice(0, 10),
        summary: {
          total_employees: employees.length,
          high_risk_count: riskAnalysis.filter(e => e.risk_level === 'high').length,
          medium_risk_count: riskAnalysis.filter(e => e.risk_level === 'medium').length
        }
      }
    });
  } catch (error) {
    console.error('AI turnover risk analysis error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== 招聘管理（简历管理）====================

const websiteService = require('../services/websiteService');

// 获取简历申请列表
router.get('/applications', authenticateToken, async (req, res) => {
  try {
    const result = await websiteService.getJobApplications(req.query);
    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Get job applications error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取简历申请统计
router.get('/applications/stats', authenticateToken, async (req, res) => {
  try {
    const stats = await websiteService.getJobApplicationsStats();
    res.json({ success: true, data: stats });
  } catch (error) {
    console.error('Get job applications stats error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取单个简历详情
router.get('/applications/:id', authenticateToken, async (req, res) => {
  try {
    const app = await websiteService.getJobApplicationDetail(req.params.id);
    if (!app) {
      return res.status(404).json({ success: false, message: '简历不存在' });
    }
    res.json({ success: true, data: app });
  } catch (error) {
    console.error('Get job application detail error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 更新简历状态
router.put('/applications/:id/status', authenticateToken, async (req, res) => {
  try {
    const { status, notes } = req.body;
    const result = await websiteService.updateJobApplicationStatus(req.params.id, status, notes, req.user);
    res.json({ success: true, data: result, message: '状态已更新' });
  } catch (error) {
    console.error('Update job application status error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 安排面试
router.put('/applications/:id/interview', authenticateToken, async (req, res) => {
  try {
    const { interviewTime, interviewLocation, interviewerId } = req.body;
    const result = await websiteService.scheduleInterview(req.params.id, {
      interviewTime, interviewLocation, interviewerId: interviewerId || req.user.id
    }, req.user);
    res.json({ success: true, data: result, message: '面试已安排' });
  } catch (error) {
    console.error('Schedule interview error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 获取招聘职位列表（来自信息公示的员工招聘类型）
router.get('/job-positions', authenticateToken, async (req, res) => {
  try {
    // Updated: Fetch Projects of type 'recruitment' instead of Disclosures
    // This allows filtering by Project (Batch) in the frontend
    const positions = await query(`
      SELECT id, name as title, type, description, created_at
      FROM website_projects
      WHERE type = 'recruitment'
      ORDER BY created_at DESC
    `);
    res.json({ success: true, data: positions });
  } catch (error) {
    console.error('Get job positions error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
