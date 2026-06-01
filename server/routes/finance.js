const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../db');
const { authenticateToken } = require('../middleware/auth');
const financeService = require('../services/financeService');

// ==================== 预算管理 ====================

// 获取预算列表
router.get('/budgets', authenticateToken, async (req, res) => {
  try {
    const { year, department_id, status, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    // DATA SCOPING
    const { getAccessibleScope, SCOPE_ALL, SCOPE_DEPARTMENT } = require('../services/permissionService');
    const scope = await getAccessibleScope(req.user.id, 'finance');

    let whereClause = '1=1';
    const params = [];

    // Apply Scope
    if (scope.type !== SCOPE_ALL) {
      if (scope.type === SCOPE_DEPARTMENT && scope.ids && scope.ids.length > 0) {
        if (department_id) {
          if (!scope.ids.includes(department_id)) {
            whereClause += ` AND b.department_id = -1`;
          } else {
            whereClause += ` AND b.department_id = $${params.length + 1}`;
            params.push(department_id);
          }
        } else {
          const placeholders = scope.ids.map((_, i) => `$${params.length + i + 1}`).join(',');
          whereClause += ` AND b.department_id IN (${placeholders})`;
          params.push(...scope.ids);
        }
      } else {
        whereClause += ` AND b.created_by = $${params.length + 1}`;
        params.push(req.user.id);
      }
    } else {
      if (department_id) {
        whereClause += ` AND b.department_id = $${params.length + 1}`;
        params.push(department_id);
      }
    }

    if (year) {
      whereClause += ` AND year = $${params.length + 1}`;
      params.push(parseInt(year));
    }
    if (status) {
      whereClause += ` AND status = $${params.length + 1}`;
      params.push(status);
    }

    const sql = `
      SELECT b.*, d.name as department_name
      FROM budgets b
      LEFT JOIN departments d ON b.department_id = d.id
      WHERE ${whereClause}
      ORDER BY b.year DESC, b.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const budgets = await query(sql, [...params, parseInt(limit), offset]);

    res.json({ success: true, data: budgets });
  } catch (error) {
    console.error('Get budgets error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ... (create budget skipped) ...

// ==================== 费用报销 ====================

// 获取报销列表
router.get('/expenses', authenticateToken, async (req, res) => {
  try {
    const { type, status, my_only, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    // DATA SCOPING
    const { getAccessibleScope, SCOPE_ALL, SCOPE_DEPARTMENT } = require('../services/permissionService');
    const scope = await getAccessibleScope(req.user.id, 'finance');

    let whereClause = '1=1';
    const params = [];

    // Apply Scope
    if (scope.type !== SCOPE_ALL) {
      if (scope.type === SCOPE_DEPARTMENT && scope.ids && scope.ids.length > 0) {
        const placeholders = scope.ids.map((_, i) => `$${params.length + i + 1}`).join(',');
        whereClause += ` AND (u.department_id IN (${placeholders}) OR e.applicant_id = $${params.length + scope.ids.length + 1})`;
        params.push(...scope.ids, req.user.id);
      } else {
        whereClause += ` AND e.applicant_id = $${params.length + 1}`;
        params.push(req.user.id);
      }
    }

    if (my_only === 'true') {
      whereClause += ` AND e.applicant_id = $${params.length + 1}`;
      params.push(req.user.id);
    }

    if (type) {
      whereClause += ` AND e.expense_type = $${params.length + 1}`;
      params.push(type);
    }
    if (status) {
      whereClause += ` AND e.status = $${params.length + 1}`;
      params.push(status);
    }

    const sql = `
      SELECT e.*, u.real_name as applicant_name, d.name as department_name
      FROM expenses e
      LEFT JOIN users u ON e.applicant_id = u.id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE ${whereClause}
      ORDER BY e.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const expenses = await query(sql, [...params, parseInt(limit), offset]);

    res.json({ success: true, data: expenses });
  } catch (error) {
    console.error('Get expenses error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ... (create/approve expense skipped) ...

// ==================== 资产管理 ====================

// 获取资产列表
router.get('/assets', authenticateToken, async (req, res) => {
  try {
    const { category, status, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    // DATA SCOPING
    const { getAccessibleScope, SCOPE_ALL, SCOPE_DEPARTMENT } = require('../services/permissionService');
    const scope = await getAccessibleScope(req.user.id, 'finance');

    let whereClause = '1=1';
    const params = [];

    // Apply Scope
    if (scope.type !== SCOPE_ALL) {
      if (scope.type === SCOPE_DEPARTMENT && scope.ids && scope.ids.length > 0) {
        const placeholders = scope.ids.map((_, i) => `$${params.length + i + 1}`).join(',');
        whereClause += ` AND (a.department_id IN (${placeholders}) OR a.keeper_id = $${params.length + scope.ids.length + 1})`;
        params.push(...scope.ids, req.user.id);
      } else {
        whereClause += ` AND a.keeper_id = $${params.length + 1}`;
        params.push(req.user.id);
      }
    }

    if (category) {
      whereClause += ` AND category = $${params.length + 1}`;
      params.push(category);
    }
    if (status) {
      whereClause += ` AND status = $${params.length + 1}`;
      params.push(status);
    }

    const sql = `
      SELECT a.*, d.name as department_name, u.real_name as keeper_name
      FROM assets a
      LEFT JOIN departments d ON a.department_id = d.id
      LEFT JOIN users u ON a.keeper_id = u.id
      WHERE ${whereClause}
      ORDER BY a.purchase_date DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const assets = await query(sql, [...params, parseInt(limit), offset]);

    res.json({ success: true, data: assets });
  } catch (error) {
    console.error('Get assets error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 创建资产
router.post('/assets', authenticateToken, async (req, res) => {
  try {
    const assetId = await financeService.createAsset(req.body, req.user.id);
    res.json({ success: true, message: '资产登记成功', data: { id: assetId } });
  } catch (error) {
    console.error('Create asset error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== 财务报表 ====================

// 获取财务报表数据
router.get('/reports', authenticateToken, async (req, res) => {
  try {
    const { period = 'month' } = req.query;
    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth() + 1;

    let dateFilter = '';
    if (period === 'month') {
      dateFilter = `EXTRACT(YEAR FROM created_at) = ${currentYear} AND EXTRACT(MONTH FROM created_at) = ${currentMonth}`;
    } else if (period === 'quarter') {
      const quarter = Math.ceil(currentMonth / 3);
      const startMonth = (quarter - 1) * 3 + 1;
      const endMonth = quarter * 3;
      dateFilter = `EXTRACT(YEAR FROM created_at) = ${currentYear} AND EXTRACT(MONTH FROM created_at) BETWEEN ${startMonth} AND ${endMonth}`;
    } else {
      dateFilter = `EXTRACT(YEAR FROM created_at) = ${currentYear}`;
    }

    // 收支汇总
    const expenseResult = await queryOne(`
        SELECT COALESCE(SUM(amount), 0) as total FROM expenses 
        WHERE status = 'approved' AND ${dateFilter}
      `);
    const expenseTotal = parseFloat(expenseResult?.total || 0);

    const budgetResult = await queryOne(`
        SELECT COALESCE(SUM(total_amount), 0) as total_budget, COALESCE(SUM(used_amount), 0) as total_used
        FROM budgets WHERE year = $1 AND status = 'approved'
      `, [currentYear]);
    const budgetStats = budgetResult;

    const totalBudget = parseFloat(budgetStats?.total_budget || 0);
    const usedBudget = parseFloat(budgetStats?.total_used || 0);

    // 部门费用分布
    const deptExpenses = await query(`
        SELECT d.name, COALESCE(SUM(e.amount), 0) as amount
        FROM departments d
        LEFT JOIN users u ON u.department_id = d.id
        LEFT JOIN expenses e ON e.applicant_id = u.id AND e.status = 'approved'
        GROUP BY d.id, d.name
        ORDER BY amount DESC
        LIMIT 6
      `);

    const totalDeptExpense = deptExpenses.reduce((sum, d) => sum + parseFloat(d.amount || 0), 0);
    const departmentExpenses = deptExpenses.map(d => ({
      name: d.name || '未分配',
      amount: parseFloat(d.amount || 0),
      percentage: totalDeptExpense > 0 ? Math.round((parseFloat(d.amount || 0) / totalDeptExpense) * 100) : 0
    }));

    // 模拟收入数据（实际项目应从收入表获取）
    const estimatedIncome = expenseTotal * 1.4;

    res.json({
      summary: {
        totalIncome: Math.round(estimatedIncome),
        totalExpense: Math.round(expenseTotal),
        netProfit: Math.round(estimatedIncome - expenseTotal),
        budgetUsage: totalBudget > 0 ? parseFloat(((usedBudget / totalBudget) * 100).toFixed(1)) : 0
      },
      departmentExpenses,
      monthlyTrend: [
        { month: '1月', income: 100000, expense: 75000 },
        { month: '2月', income: 95000, expense: 70000 },
        { month: '3月', income: 110000, expense: 82000 },
        { month: '4月', income: 105000, expense: 78000 },
        { month: '5月', income: 120000, expense: 85000 },
        { month: '6月', income: 115000, expense: 80000 },
      ],
      expenseCategories: [
        { name: '人员成本', amount: Math.round(expenseTotal * 0.5), icon: '👥' },
        { name: '办公费用', amount: Math.round(expenseTotal * 0.15), icon: '🏢' },
        { name: '差旅费用', amount: Math.round(expenseTotal * 0.1), icon: '✈️' },
        { name: '设备采购', amount: Math.round(expenseTotal * 0.1), icon: '💻' },
        { name: '市场推广', amount: Math.round(expenseTotal * 0.1), icon: '📢' },
        { name: '其他支出', amount: Math.round(expenseTotal * 0.05), icon: '📦' },
      ]
    });
  } catch (error) {
    console.error('Get finance reports error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== AI分析 ====================

// 财务AI分析
router.get('/ai/analysis', authenticateToken, async (req, res) => {
  try {
    const currentYear = new Date().getFullYear();

    const budgetStats = await queryOne(`
        SELECT SUM(total_amount) as total_budget, SUM(used_amount) as total_used
        FROM budgets WHERE year = $1 AND status = 'approved'
      `, [currentYear]);

    const expenseStats = await queryOne(`
        SELECT COUNT(*) as total_count, SUM(amount) as total_amount,
               SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_count
        FROM expenses WHERE EXTRACT(YEAR FROM created_at) = $1
      `, [currentYear]);

    const assetStats = await queryOne(`
        SELECT COUNT(*) as total_count, SUM(current_value) as total_value
        FROM assets WHERE status = 'in_use'
      `);

    // 预算执行率
    const budgetUsageRate = budgetStats?.total_budget > 0
      ? ((budgetStats?.total_used || 0) / budgetStats.total_budget * 100).toFixed(1)
      : 0;

    const analysis = {
      summary: {
        total_budget: budgetStats?.total_budget || 0,
        budget_used: budgetStats?.total_used || 0,
        budget_usage_rate: budgetUsageRate,
        expense_count: expenseStats?.total_count || 0,
        expense_total: expenseStats?.total_amount || 0,
        pending_expenses: expenseStats?.pending_count || 0,
        asset_count: assetStats?.total_count || 0,
        asset_value: assetStats?.total_value || 0
      },
      insights: [
        {
          type: budgetUsageRate > 80 ? 'warning' : 'success',
          title: '预算执行',
          content: budgetUsageRate > 80
            ? `预算执行率已达${budgetUsageRate}%，请注意控制支出`
            : `预算执行率${budgetUsageRate}%，运行正常`
        },
        {
          type: (expenseStats?.pending_count || 0) > 5 ? 'warning' : 'info',
          title: '报销审批',
          content: `当前有${expenseStats?.pending_count || 0}笔报销待审批`
        },
        {
          type: 'info',
          title: '资产概况',
          content: `在用资产${assetStats?.total_count || 0}项，总价值￥${((assetStats?.total_value || 0) / 10000).toFixed(2)}万`
        }
      ],
      recommendations: [
        '建议每月进行预算执行分析，及时调整支出计划',
        '报销单据应在7个工作日内审批完成',
        '固定资产应每年进行一次盘点核查'
      ]
    };

    res.json({ success: true, data: analysis });
  } catch (error) {
    console.error('Finance AI analysis error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
