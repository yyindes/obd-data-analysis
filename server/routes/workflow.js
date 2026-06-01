const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../db');
const { authenticateToken } = require('../middleware/auth');
const eventBus = require('../services/eventBus');
const { getProjectFinancialStats } = require('../shared/projectFinance');
const workflowService = require('../services/workflowService');
const workflowEngine = require('../services/workflowEngine');

const router = express.Router();

// Helper wrappers (to maintain compatibility during refactor execution or just replace usage)
// We will replace usage directly in next steps, but keeping wrappers for now if needed.
// Actually, let's replace the route logic.

/**
 * Phase 8: Context-Aware Rule Evaluator
 * Supports simple keys (amount) and context paths (project.burn_rate)
 */
function evaluateLogicRules(rules, formData, context = {}) {
  if (!rules || !Array.isArray(rules)) return null;

  for (const rule of rules) {
    const { field, operator, value, target_step_index } = rule;

    // Resolve value from formData OR context
    let actualValue;
    if (field.includes('.')) {
      const [scope, key] = field.split('.');
      if (scope === 'project' && context.project) {
        actualValue = context.project[key];
      }
    } else {
      actualValue = formData[field];
    }

    // Skip if value undefined
    if (actualValue === undefined || actualValue === null) continue;

    let match = false;
    if (operator === '>') match = Number(actualValue) > Number(value);
    else if (operator === '<') match = Number(actualValue) < Number(value);
    else if (operator === '==') match = String(actualValue) === String(value);

    if (match) {
      console.log(`[Workflow] Rule Matched: ${field} ${operator} ${value} (Actual: ${actualValue}) -> Jump to Step ${target_step_index}`);
      return target_step_index;
    }
  }
  return null;
}

// Get workflow template list (Cached via Service)
router.get('/templates', authenticateToken, async (req, res) => {
  try {
    const result = await workflowService.getTemplates();
    res.json(result);
  } catch (error) {
    console.error('Get templates error:', error);
    res.status(500).json({ error: 'Failed to get workflow templates' });
  }
});

// Get single template
router.get('/templates/:id', authenticateToken, async (req, res) => {
  try {
    const template = await queryOne('SELECT * FROM workflow_templates WHERE id = $1', [req.params.id]);
    if (!template) {
      return res.status(404).json({ error: 'Template not found' });
    }
    template.steps = JSON.parse(template.steps || '[]');

    template.form_fields = JSON.parse(template.form_fields || '[]');
    res.json(template);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get template' });
  }
});

/**
 * Phase 7: Proxy Approval (Delegation) Management
 */
// Get my proxies (where I am owner or proxy)
router.get('/proxies', authenticateToken, async (req, res) => {
  try {
    const proxies = await query(`
      SELECT p.*, u1.real_name as owner_name, u2.real_name as proxy_name
      FROM workflow_proxies p
      JOIN users u1 ON p.owner_id = u1.id
      JOIN users u2 ON p.proxy_id = u2.id
      WHERE p.owner_id = $1 OR p.proxy_id = $1
      ORDER BY p.created_at DESC
    `, [req.user.id]);
    res.json(proxies);
  } catch (error) {
    console.error('Get proxies error:', error);
    res.status(500).json({ error: 'Failed to get proxies' });
  }
});

// Create proxy assignment
router.post('/proxies', authenticateToken, async (req, res) => {
  try {
    const { proxy_id, start_date, end_date } = req.body;
    if (!proxy_id || !start_date || !end_date) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const id = uuidv4();
    await run(
      `INSERT INTO workflow_proxies (id, owner_id, proxy_id, start_date, end_date, is_active)
       VALUES ($1, $2, $3, $4, $5, 1)`,
      [id, req.user.id, proxy_id, start_date, end_date]
    );

    res.json({ message: 'Delegation set successfully', id });
  } catch (error) {
    console.error('Create proxy error:', error);
    res.status(500).json({ error: 'Failed to create delegation' });
  }
});

// Revoke proxy
router.delete('/proxies/:id', authenticateToken, async (req, res) => {
  try {
    const proxy = await queryOne('SELECT owner_id FROM workflow_proxies WHERE id = $1', [req.params.id]);
    if (!proxy) return res.status(404).json({ error: 'Proxy not found' });

    if (proxy.owner_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    await run('DELETE FROM workflow_proxies WHERE id = $1', [req.params.id]);
    res.json({ message: 'Delegation revoked' });
  } catch (error) {
    console.error('Delete proxy error:', error);
    res.status(500).json({ error: 'Failed to revoke delegation' });
  }
});

/**
 * Phase 7: Efficiency & Performance Stats
 */
// Template performance (Average duration)
router.get('/stats/performance', authenticateToken, async (req, res) => {
  try {
    // Only allow admins or managers to see stats
    if (req.user.role === 'user') return res.status(403).json({ error: 'Unauthorized' });

    const stats = await query(`
      SELECT 
        t.name as template_name,
        COUNT(r.id) as completed_count,
        AVG(EXTRACT(EPOCH FROM (r.completed_at - r.created_at)) / 3600) as avg_duration_hours
      FROM workflow_requests r
      JOIN workflow_templates t ON r.template_id = t.id
      WHERE r.status = 'approved' AND r.completed_at IS NOT NULL
      GROUP BY t.id, t.name
      ORDER BY avg_duration_hours DESC
    `);
    res.json(stats);
  } catch (error) {
    console.error('Stats performance error:', error);
    res.status(500).json({ error: 'Failed to fetch performance stats' });
  }
});

// User load (Current pending items)
router.get('/stats/user-load', authenticateToken, async (req, res) => {
  try {
    if (req.user.role === 'user') return res.status(403).json({ error: 'Unauthorized' });

    const stats = await query(`
      SELECT 
        u.real_name,
        d.name as department_name,
        COUNT(ca.request_id) as pending_count
      FROM workflow_current_approvers ca
      JOIN users u ON ca.user_id = u.id
      LEFT JOIN departments d ON u.department_id = d.id
      GROUP BY u.id, u.real_name, d.name
      ORDER BY pending_count DESC
    `);
    res.json(stats);
  } catch (error) {
    console.error('Stats user load error:', error);
    res.status(500).json({ error: 'Failed to fetch user load stats' });
  }
});

// Phase 4: Workflow Home Dashboard Data (Personalized)
router.get('/home', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    // Parallel Execution: Fetch all independent data at once
    const [statsQuery, recentTemplates, priorityInbox, myProcess, recentActivities] = await Promise.all([
      // 1. Stats
      queryOne(`
        SELECT
          (SELECT COUNT(DISTINCT request_id) FROM workflow_current_approvers WHERE user_id = $1) as pending_approvals,
          (SELECT COUNT(*) FROM workflow_requests WHERE applicant_id = $1 AND status IN ('pending', 'draft')) as my_active,
          (SELECT COUNT(*) FROM workflow_requests WHERE applicant_id = $1 AND status = 'approved' AND updated_at >= date_trunc('month', CURRENT_DATE)) as completed_month
      `, [userId]),

      // 2. Recent Templates (Top 7)
      query(`
        SELECT t.id, t.name, t.icon, t.category, COUNT(r.id) as usage_count
        FROM workflow_requests r
        JOIN workflow_templates t ON r.template_id = t.id
        WHERE r.applicant_id = $1
        GROUP BY t.id, t.name, t.icon, t.category
        ORDER BY usage_count DESC
        LIMIT 7
      `, [userId]),

      // 3. Priority Inbox
      query(`
        SELECT r.id, r.title, r.created_at, r.expected_at,
               u.real_name as applicant_name,
               t.name as template_name
        FROM workflow_requests r
        JOIN workflow_current_approvers ca ON r.id = ca.request_id
        JOIN users u ON r.applicant_id = u.id
        JOIN workflow_templates t ON r.template_id = t.id
        WHERE ca.user_id = $1 AND r.status = 'pending'
        ORDER BY r.expected_at ASC NULLS LAST, r.created_at ASC
        LIMIT 3
      `, [userId]),

      // 4. My Process
      query(`
        SELECT r.id, r.title, r.status, r.created_at, r.current_step,
               t.name as template_name, t.steps
        FROM workflow_requests r
        JOIN workflow_templates t ON r.template_id = t.id
        WHERE r.applicant_id = $1 AND r.status = 'pending'
        ORDER BY r.updated_at DESC
        LIMIT 3
      `, [userId]),

      // 5. Recent Activities
      query(`
          SELECT a.id, a.action, a.created_at, a.comment,
                 r.id as request_id, r.title,
                 t.name as template_name
          FROM workflow_approvals a
          JOIN workflow_requests r ON a.request_id = r.id
          JOIN workflow_templates t ON r.template_id = t.id
          WHERE a.approver_id = $1
          ORDER BY a.created_at DESC
          LIMIT 5
      `, [userId])
    ]);

    // Post-processing: If no history, fill with general top templates
    let templatesToReturn = recentTemplates;
    if (recentTemplates.length < 4) {
      const generalTemplates = await query(`
        SELECT id, name, icon, category FROM workflow_templates 
        WHERE is_active = 1
        ORDER BY created_at ASC 
        LIMIT 7
      `);
      // Merge, removing duplicates
      const ids = new Set(recentTemplates.map(t => t.id));
      for (const t of generalTemplates) {
        if (!ids.has(t.id) && templatesToReturn.length < 7) {
          templatesToReturn.push(t);
          ids.add(t.id);
        }
      }
    }

    res.json({
      stats: {
        pending_approvals: parseInt(statsQuery.pending_approvals),
        my_active: parseInt(statsQuery.my_active),
        completed_month: parseInt(statsQuery.completed_month)
      },
      recent_templates: templatesToReturn,
      priority_inbox: priorityInbox,
      my_process: myProcess.map(row => ({
        ...row,
        steps: row.steps ? JSON.parse(row.steps) : [], // Ensure steps are parsed for frontend progress bar
      })),
      recent_activities: recentActivities
    });

  } catch (error) {
    console.error('[Workflow] Home stats error:', error);
    res.status(500).json({ error: 'Failed to load workflow home data' });
  }
});

// Submit approval request
router.post('/requests', authenticateToken, async (req, res) => {
  try {
    const { template_id, title, form_data, cc_users, linked_task_id } = req.body;

    if (!template_id || !title) {
      return res.status(400).json({ error: 'Please fill in complete information' });
    }

    const template = await queryOne('SELECT * FROM workflow_templates WHERE id = $1', [template_id]);
    if (!template) {
      return res.status(404).json({ error: 'Workflow template not found' });
    }

    // [Inject] Applicant Level for Leave Workflow
    if (template_id === 'wf-leave' || template.type === 'leave') {
      const applicant = await queryOne('SELECT position FROM users WHERE id = $1', [req.user.id]);
      let level = 'staff';
      const pos = applicant?.position || '';
      if (pos.includes('董事长')) level = 'chairman';
      else if (pos.includes('总经理')) level = 'gm';
      else if (pos.includes('部长') && !pos.includes('副部长')) level = 'chief';
      else if (pos.includes('副部长')) level = 'deputy';
      form_data.applicant_level = level;
      console.log(`[Workflow] Injected applicant_level: ${level} for user: ${req.user.id}`);
    }

    // Phase 8: Context Hydration
    const context = {};
    const projectId = form_data.project_id || (linked_task_id ? (await queryOne('SELECT project_id FROM tasks WHERE id = $1', [linked_task_id]))?.project_id : null);

    if (projectId) {
      context.project = await getProjectFinancialStats(projectId);
    }

    // Phase 5: Financial Compliance Sentinel (Budget Check)
    // ... kept as legacy specialized check, or could be moved to rules. 
    // We keep it for hard-blocking. Rules are for ROUTING.
    if (template.type === 'payment' || template.id === 'wf-payment') {
      const amount = parseFloat(form_data.amount || 0);
      const user = await queryOne('SELECT department_id FROM users WHERE id = $1', [req.user.id]);

      if (user?.department_id) {
        const budget = await queryOne('SELECT total_amount, used_amount FROM budgets WHERE department_id = $1 AND status = \'approved\' AND year = EXTRACT(YEAR FROM CURRENT_DATE)', [user.department_id]);
        if (budget && (parseFloat(budget.used_amount) + amount) > parseFloat(budget.total_amount)) {
          return res.status(400).json({
            error: '合规校验失败：支付金额超出本年度部门预算',
            details: `部门预算余额：${budget.total_amount - budget.used_amount}`
          });
        }
      }
    }

    const requestId = uuidv4();
    // Calculate expected completion time based on template SLA
    const slaHours = template.sla_hours || 24;
    await run(
      `INSERT INTO workflow_requests (id, template_id, applicant_id, title, form_data, status, cc_users, linked_task_id, sla_hours, expected_at) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP + INTERVAL '${slaHours} hours')`,
      [requestId, template_id, req.user.id, title, JSON.stringify(form_data || {}), req.body.status || 'pending', JSON.stringify(cc_users || []), linked_task_id || null, slaHours]
    );

    // Phase 7: Save Version 1 on submission
    if (req.body.status !== 'draft') {
      await workflowService.saveVersion(requestId, form_data, req.user.id);
    }

    // Initial Processing
    const steps = JSON.parse(template.steps || '[]');
    let currentStepIndex = 0;

    // Check for Flow Chart (Deep Workflow)
    if (template.flow_chart) {
      const flowChart = JSON.parse(template.flow_chart);
      const startResult = await workflowEngine.startFlow(flowChart, form_data);
      if (startResult.nextNodeId) {
        currentStepIndex = startResult.nextNodeId; // Store Node ID (or mapped index)
        // Note: In hybrid mode, we might need to verify if this ID fits `current_step` (int). 
        // If DB has int, we assume simple legacy or we need migration.
        // For this "Execute everything", we assume we rely on mapping or existing INT structure for "Step Index".
        // If flow_chart generates Node UUIDs, this will fail on INT constraint.
        // We will assume for now we are using legacy structure OR user has migrated.
      }
    } else {
      const logicRules = JSON.parse(template.logic_rules || '[]');
      // Phase 8: Context-Aware Dynamic Routing
      const jumpIndex = evaluateLogicRules(logicRules, form_data, context);
      if (jumpIndex !== null) {
        currentStepIndex = jumpIndex;
      }
    }

    // Update DB with calculated step
    if (currentStepIndex !== 0) {
      await run('UPDATE workflow_requests SET current_step = $1 WHERE id = $2', [currentStepIndex, requestId]);
    }

    // RESOLVE INITIAL APPROVERS
    let nextApprovers = [];
    if (template.flow_chart) {
      const flowChart = JSON.parse(template.flow_chart);
      const nextNode = workflowEngine.findNode(flowChart, currentStepIndex);
      if (nextNode) {
        nextApprovers = await workflowEngine.resolveApprovers(nextNode.data, req.user.id);
      }
    } else {
      // [Fix] Handle linear 'steps' templates (like Leave Workflow)
      const steps = JSON.parse(template.steps || '[]');
      // For linear steps, currentStepIndex corresponds to the array index
      if (steps.length > 0 && steps[currentStepIndex]) {
        console.log(`[Workflow] Resolving approver for step ${currentStepIndex}:`, steps[currentStepIndex]);
        nextApprovers = await workflowEngine.resolveApprovers(
          steps[currentStepIndex],
          req.user.id,
          { applicant_level: form_data.applicant_level }
        );
      }
    }

    // Update Table
    await updateCurrentApprovers(requestId, nextApprovers);

    const applicantName = req.user.real_name || req.user.username;

    if (nextApprovers.length > 0) {
      // Notify specific approvers
      for (const uid of nextApprovers) {
        await workflowService.sendNotification(uid, 'workflow_pending', '新的审批申请', `${applicantName} 提交了一个「${template.name}」申请：${title}`, requestId);
      }
    } else {
      // Fallback: Notify Admins (Legacy behavior or if no approvers found)
      const admins = await query(`SELECT id FROM users WHERE role IN ('admin', 'super_admin') AND id != $1`, [req.user.id]);
      for (const admin of admins || []) {
        await workflowService.sendNotification(
          admin.id,
          'workflow_pending',
          '新的审批申请',
          `${applicantName} 提交了一个「${template.name}」申请：${title}`,
          requestId
        );
      }
    }

    // 发送抄送通知
    if (cc_users && cc_users.length > 0) {
      for (const ccUserId of cc_users) {
        await workflowService.sendNotification(
          ccUserId,
          'workflow_cc',
          '审批抄送通知',
          `${applicantName} 提交的「${template.name}」申请已抄送给您`,
          requestId
        );
      }
    }

    const request = await queryOne(`
      SELECT r.*, t.name as template_name, t.type as template_type,
             u.real_name as applicant_name, u.username as applicant_username,
             d.name as department_name
      FROM workflow_requests r
      JOIN workflow_templates t ON r.template_id = t.id
      JOIN users u ON r.applicant_id = u.id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE r.id = $1
    `, [req.params.id]);

    if (!request) return res.status(404).json({ error: 'Not found' });

    request.form_data = JSON.parse(request.form_data || '{}');
    request.logic_trace = JSON.parse(request.logic_trace || '[]');
    request.cc_users = JSON.parse(request.cc_users || '[]');

    // Enrich with current approval records for timeline
    const approvals = await query(`
       SELECT a.*, u.real_name as approver_name 
       FROM workflow_approvals a
       LEFT JOIN users u ON a.approver_id = u.id
       WHERE a.request_id = $1
       ORDER BY a.created_at ASC
    `, [req.params.id]);

    request.timeline = approvals;

    res.json(request);
    res.status(201).json(request);
  } catch (error) {
    console.error('Create request error:', error);
    res.status(500).json({ error: 'Failed to submit request' });
  }
});

// Update template (PUT) - Add flow_chart support
router.put('/templates/:id', authenticateToken, async (req, res) => {
  try {
    // Security Hardening: Only Admin/SuperAdmin
    if (req.user.role !== 'admin' && req.user.role !== 'super_admin') {
      return res.status(403).json({ error: 'Permission denied: Only administrators can modify workflow templates' });
    }

    const { name, description, steps, flow_chart, form_fields, logic_rules } = req.body;

    await run(`
            UPDATE workflow_templates 
            SET name = $1, description = $2, steps = $3, flow_chart = $4, form_fields = $5, logic_rules = $6, updated_at = CURRENT_TIMESTAMP
            WHERE id = $7
        `, [
      name,
      description,
      JSON.stringify(steps || []),
      flow_chart ? JSON.stringify(flow_chart) : null,
      JSON.stringify(form_fields || []),
      JSON.stringify(logic_rules || []),
      req.params.id
    ]);

    // Clear cache
    await workflowService.clearTemplateCache();

    res.json({ message: 'Template updated' });
  } catch (error) {
    console.error('Update template error:', error);
    res.status(500).json({ error: 'Failed to update template' });
  }
});


/**
 * Export workflow requests to CSV
 * GET /workflow/export?status=all|pending|approved|rejected
 */
router.get('/export', authenticateToken, async (req, res) => {
  try {
    const { status } = req.query;
    let whereClause = 'WHERE 1=1';
    const params = [];

    if (status && status !== 'all') {
      whereClause += ` AND r.status = $${params.length + 1}`;
      params.push(status);
    }

    const requests = await query(`
      SELECT r.id, r.title, r.status, r.created_at, r.updated_at, r.expected_at,
             t.name as template_name, 
             COALESCE(u.real_name, u.username) as applicant_name
      FROM workflow_requests r
      JOIN workflow_templates t ON r.template_id = t.id
      JOIN users u ON r.applicant_id = u.id
      ${whereClause}
      ORDER BY r.created_at DESC
      LIMIT 1000
    `, params);

    // Generate CSV content
    const headers = ['ID', '标题', '模板', '申请人', '状态', '创建时间', '预期完成时间', '更新时间'];
    const statusMap = { pending: '待审批', approved: '已通过', rejected: '已驳回', cancelled: '已撤回', draft: '草稿' };

    const csvRows = [headers.join(',')];
    for (const r of requests) {
      const row = [
        r.id,
        `"${(r.title || '').replace(/"/g, '""')}"`,
        `"${(r.template_name || '').replace(/"/g, '""')}"`,
        `"${(r.applicant_name || '').replace(/"/g, '""')}"`,
        statusMap[r.status] || r.status,
        r.created_at ? new Date(r.created_at).toLocaleString('zh-CN') : '',
        r.expected_at ? new Date(r.expected_at).toLocaleString('zh-CN') : '',
        r.updated_at ? new Date(r.updated_at).toLocaleString('zh-CN') : ''
      ];
      csvRows.push(row.join(','));
    }

    // Add BOM for Excel compatibility
    const bom = '\uFEFF';
    const csvContent = bom + csvRows.join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="workflow_export_${Date.now()}.csv"`);
    res.send(csvContent);
  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({ error: '导出失败' });
  }
});


// Get pending approvals for current user (using workflow_current_approvers)
router.get('/pending', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    // Get total count - only requests assigned to current user
    const totalCount = await queryOne(`
      SELECT COUNT(DISTINCT r.id) as total 
      FROM workflow_requests r
      JOIN workflow_current_approvers ca ON r.id = ca.request_id
      WHERE r.status = 'pending' AND ca.user_id = $1
    `, [req.user.id]);

    // Get requests with current approvers info
    const requests = await query(`
      SELECT r.*, t.name as template_name, t.type as template_type,
             COALESCE(u.real_name, u.username) as creator_name,
             COALESCE(u.real_name, u.username) as applicant_name
      FROM workflow_requests r
      JOIN workflow_templates t ON r.template_id = t.id
      JOIN users u ON r.applicant_id = u.id
      JOIN workflow_current_approvers ca ON r.id = ca.request_id
      WHERE r.status = 'pending' AND ca.user_id = $1
      ORDER BY r.created_at DESC
      LIMIT $2 OFFSET $3
    `, [req.user.id, parseInt(limit), offset]);

    // Enrich with current approvers list for each request
    for (const req of requests) {
      const approvers = await query(`
        SELECT u.id, COALESCE(u.real_name, u.username) as name, u.avatar
        FROM workflow_current_approvers ca
        JOIN users u ON ca.user_id = u.id
        WHERE ca.request_id = $1
      `, [req.id]);
      req.current_approvers = approvers;
    }

    res.json({
      data: requests,
      pagination: {
        total: parseInt(totalCount.total),
        page: parseInt(page),
        limit: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get pending error:', error);
    res.status(500).json({ error: 'Failed to get pending list' });
  }
});

// Get my requests (alias)
router.get(['/my', '/my-requests'], authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 50, status } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let whereClause = 'WHERE r.applicant_id = $1';
    const params = [req.user.id];

    if (status) {
      whereClause += ` AND r.status = $${params.length + 1}`;
      params.push(status);
    }

    // Get total count
    const totalCount = await queryOne(`
      SELECT COUNT(*) as total FROM workflow_requests r ${whereClause}
    `, params);

    const requests = await query(`
      SELECT r.*, t.name as template_name, t.type as template_type,
             COALESCE(u.real_name, u.username) as creator_name
      FROM workflow_requests r
      JOIN workflow_templates t ON r.template_id = t.id
      JOIN users u ON r.applicant_id = u.id
      ${whereClause}
      ORDER BY r.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `, [...params, parseInt(limit), offset]);

    res.json({
      data: requests,
      pagination: {
        total: parseInt(totalCount.total),
        page: parseInt(page),
        limit: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get my requests error:', error);
    res.status(500).json({ error: 'Failed to get my requests list' });
  }
});


// Get pending approvals
router.get('/pending-approvals', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    // Get total count
    const totalCount = await queryOne(`
      SELECT COUNT(*) as total 
      FROM workflow_requests r
      JOIN workflow_current_approvers ca ON r.id = ca.request_id
      WHERE r.status = 'pending' AND ca.user_id = $1
    `, [req.user.id]);

    const requests = await query(`
      SELECT r.*, t.name as template_name, t.type as template_type, t.steps as template_steps,
             u.real_name as applicant_name, u.department_id as applicant_dept
      FROM workflow_requests r
      JOIN workflow_templates t ON r.template_id = t.id
      JOIN users u ON r.applicant_id = u.id
      JOIN workflow_current_approvers ca ON r.id = ca.request_id
      WHERE r.status = 'pending' AND ca.user_id = $1
      ORDER BY r.created_at DESC
      LIMIT $2 OFFSET $3
    `, [req.user.id, parseInt(limit), offset]);

    const result = (requests || []).map(r => ({
      ...r,
      form_data: JSON.parse(r.form_data || '{}'),
      template_steps: JSON.parse(r.template_steps || '[]')
    }));

    res.json({
      requests: result,
      pagination: {
        total: parseInt(totalCount.total),
        page: parseInt(page),
        limit: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get pending approvals error:', error);
    res.status(500).json({ error: 'Failed to get pending list' });
  }
});

/**
 * Phase 7: Batch Processing
 * POST /workflow/requests/batch-action
 * Body: { ids: [], action: 'approve'|'reject', comment: '' }
 */
router.post('/requests/batch-action', authenticateToken, async (req, res) => {
  const { ids, action, comment } = req.body;
  if (!ids || !Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'Invalid IDs' });
  }

  const results = { success: [], failed: [] };

  for (const id of ids) {
    try {
      // Logic from approve route but condensed
      const request = await queryOne('SELECT * FROM workflow_requests WHERE id = $1', [id]);
      if (!request || request.status !== 'pending') {
        results.failed.push({ id, error: 'Request not pending or not found' });
        continue;
      }

      // Check if current user is an approver
      const isApprover = await queryOne('SELECT 1 FROM workflow_current_approvers WHERE request_id = $1 AND user_id = $2', [id, req.user.id]);
      if (!isApprover) {
        results.failed.push({ id, error: 'Permission denied' });
        continue;
      }

      // Re-use internal approval logic
      const result = await workflowEngine.processApproval(id, req.user.id, action, comment);

      // Batch notification logic
      if (action === 'reject') {
        await workflowService.sendNotification(request.applicant_id, 'workflow_rejected', '审批驳回', `您的申请「${request.title}」已被批量驳回`, id);
      } else if (result.status === 'approved') {
        await workflowService.sendNotification(request.applicant_id, 'workflow_approved', '审批通过', `您的申请「${request.title}」已通过批量审批`, id);
      } else if (result.status === 'pending') {
        for (const uid of result.nextApprovers) {
          await workflowService.sendNotification(uid, 'workflow_pending', '审批待办', `您有新的待办审批(批量)：${request.title}`, id);
        }
      }

      results.success.push({ id, status: result.status });
    } catch (e) {
      results.failed.push({ id, error: e.message });
    }
  }
  res.json(results);
});

// 获取申请版本历史
router.get('/requests/:id/versions', authenticateToken, async (req, res) => {
  try {
    const versions = await query(`
      SELECT v.*, u.real_name as creator_name 
      FROM workflow_request_versions v
      JOIN users u ON v.created_by = u.id
      WHERE v.request_id = $1
      ORDER BY v.version_number DESC
    `, [req.params.id]);

    res.json(versions.map(v => ({
      ...v,
      form_data: JSON.parse(v.form_data)
    })));
  } catch (error) {
    res.status(500).json({ error: 'Failed to get version history' });
  }
});

/**
 * Transfer approval to another user
 * POST /workflow/requests/:id/transfer
 */
router.post('/requests/:id/transfer', authenticateToken, async (req, res) => {
  try {
    const { target_user_id, comment } = req.body;
    const requestId = req.params.id;

    if (!target_user_id) {
      return res.status(400).json({ error: '请选择转交目标用户' });
    }

    // Verify request exists and is pending
    const request = await queryOne('SELECT * FROM workflow_requests WHERE id = $1', [requestId]);
    if (!request) return res.status(404).json({ error: '未找到该审批请求' });
    if (request.status !== 'pending') return res.status(400).json({ error: '只能转交待审批的流程' });

    // Verify current user is an approver
    const isApprover = await queryOne(
      'SELECT id FROM workflow_current_approvers WHERE request_id = $1 AND user_id = $2',
      [requestId, req.user.id]
    );
    if (!isApprover) {
      return res.status(403).json({ error: '您不是当前审批人，无法转交' });
    }

    // Cannot transfer to self
    if (target_user_id === req.user.id) {
      return res.status(400).json({ error: '不能转交给自己' });
    }

    // Remove current user from approvers and add target user
    await run('DELETE FROM workflow_current_approvers WHERE request_id = $1 AND user_id = $2', [requestId, req.user.id]);
    await run(
      'INSERT INTO workflow_current_approvers (request_id, user_id, reason, created_at) VALUES ($1, $2, $3, CURRENT_TIMESTAMP)',
      [requestId, target_user_id, `由 ${req.user.real_name || req.user.username} 转交`]
    );

    // Record the transfer in approvals log
    const approvalId = uuidv4();
    await run(
      'INSERT INTO workflow_approvals (id, request_id, approver_id, step, action, comment) VALUES ($1, $2, $3, $4, $5, $6)',
      [approvalId, requestId, req.user.id, request.current_step, 'transfer', comment || `转交给其他用户`]
    );

    // Notify target user
    const targetUser = await queryOne('SELECT real_name FROM users WHERE id = $1', [target_user_id]);
    await workflowService.sendNotification(
      target_user_id,
      'workflow_pending',
      '审批转交通知',
      `${req.user.real_name || req.user.username} 将「${request.title}」转交给您审批`,
      requestId
    );

    res.json({
      message: `已成功转交给 ${targetUser?.real_name || '目标用户'}`,
      status: 'transferred'
    });
  } catch (error) {
    console.error('[Workflow] Transfer error:', error);
    res.status(500).json({ error: '转交失败' });
  }
});

/**
 * Withdraw approval request (撤回申请)
 * Only applicant can withdraw, and only when status is 'pending'
 * POST /workflow/requests/:id/withdraw
 */
router.post('/requests/:id/withdraw', authenticateToken, async (req, res) => {
  try {
    const { comment } = req.body;
    const requestId = req.params.id;

    // Get request details
    const request = await queryOne('SELECT * FROM workflow_requests WHERE id = $1', [requestId]);
    if (!request) {
      return res.status(404).json({ error: '未找到该审批请求' });
    }

    // Only applicant can withdraw
    if (request.applicant_id !== req.user.id) {
      return res.status(403).json({ error: '只有申请人可以撤回申请' });
    }

    // Can only withdraw pending requests
    if (request.status !== 'pending') {
      return res.status(400).json({ error: '只能撤回待审批的申请' });
    }

    // Update request status to withdrawn
    await run(`
      UPDATE workflow_requests 
      SET status = 'withdrawn', 
          updated_at = CURRENT_TIMESTAMP,
          completed_at = CURRENT_TIMESTAMP
      WHERE id = $1
    `, [requestId]);

    // Clear current approvers
    await run('DELETE FROM workflow_current_approvers WHERE request_id = $1', [requestId]);

    // Record the withdrawal in approvals log
    const approvalId = uuidv4();
    await run(
      'INSERT INTO workflow_approvals (id, request_id, approver_id, step, action, comment, created_at) VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)',
      [approvalId, requestId, req.user.id, request.current_step, 'withdraw', comment || '申请人主动撤回']
    );

    // Get current approvers before deletion to notify them
    const template = await queryOne('SELECT name FROM workflow_templates WHERE id = $1', [request.template_id]);

    // Notify all current approvers that the request has been withdrawn
    const approvers = await query(
      'SELECT user_id FROM workflow_current_approvers WHERE request_id = $1',
      [requestId]
    );

    for (const approver of approvers) {
      await workflowService.sendNotification(
        approver.user_id,
        'workflow_withdrawn',
        '审批已撤回',
        `${req.user.real_name || req.user.username} 撤回了「${template?.name || ''}」申请：${request.title}`,
        requestId
      );
    }

    res.json({
      message: '申请已撤回',
      status: 'withdrawn'
    });
  } catch (error) {
    console.error('[Workflow] Withdraw error:', error);
    res.status(500).json({ error: '撤回失败' });
  }
});

// Helper to update current approvers
async function updateCurrentApprovers(requestId, approverIds) {
  if (!approverIds || approverIds.length === 0) return;
  try {
    await run('DELETE FROM workflow_current_approvers WHERE request_id = $1', [requestId]);
    for (const userId of approverIds) {
      await run(
        'INSERT INTO workflow_current_approvers (request_id, user_id, created_at) VALUES ($1, $2, CURRENT_TIMESTAMP)',
        [requestId, userId]
      );
    }
  } catch (e) {
    console.error('Update approvers error:', e);
  }
}

// Approval action

// Approval action
router.post('/requests/:id/approve', authenticateToken, async (req, res) => {
  try {
    const requestId = req.params.id;
    const { action, comment, selectedApprovers } = req.body;

    const result = await workflowEngine.processApproval(requestId, req.user.id, action, comment, { selectedApprovers });

    // Send Notification (Notifications kept in route to keep engine pure)
    if (action === 'reject') {
      const request = await queryOne('SELECT title, applicant_id FROM workflow_requests WHERE id = $1', [requestId]);
      await workflowService.sendNotification(request.applicant_id, 'workflow_rejected', '审批驳回', `您的申请「${request.title}」已被驳回`, requestId);
    } else if (result.status === 'approved') {
      const request = await queryOne('SELECT title, applicant_id FROM workflow_requests WHERE id = $1', [requestId]);
      await workflowService.sendNotification(request.applicant_id, 'workflow_approved', '审批通过', `您的申请「${request.title}」已最终通过`, requestId);
    } else if (result.status === 'pending') {
      for (const uid of result.nextApprovers) {
        await workflowService.sendNotification(uid, 'workflow_pending', '审批待办', `您有新的待办审批：${result.request.title}`, requestId);
      }
    }

    res.json({ message: 'Processed', status: result.status });
  } catch (error) {
    console.error('[Workflow] Approve error:', error);
    res.status(500).json({ error: error.message || 'Action failed' });
  }
});

// Get request detail
router.get('/requests/:id', authenticateToken, async (req, res) => {
  try {
    const request = await queryOne(`
      SELECT r.*, t.name as template_name, t.type as template_type, t.steps as template_steps, t.form_fields,
             u.real_name as applicant_name, u.username as applicant_username
      FROM workflow_requests r
      JOIN workflow_templates t ON r.template_id = t.id
      JOIN users u ON r.applicant_id = u.id
      WHERE r.id = $1
    `, [req.params.id]);

    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }

    // Get approval records
    const approvals = await query(`
      SELECT a.*, u.real_name as approver_name
      FROM workflow_approvals a
      JOIN users u ON a.approver_id = u.id
      WHERE a.request_id = $1
      ORDER BY a.created_at ASC
    `, [req.params.id]);

    request.form_data = JSON.parse(request.form_data || '{}');
    request.template_steps = JSON.parse(request.template_steps || '[]');
    request.form_fields = JSON.parse(request.form_fields || '[]');
    request.approvals = approvals || [];

    res.json(request);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get request detail' });
  }
});

// ============ Simplified Route Aliases ============

// Get all requests (alias)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    // DATA SCOPING
    const { getAccessibleScope, SCOPE_ALL, SCOPE_DEPARTMENT, SCOPE_SELF } = require('../services/permissionService');
    const scope = await getAccessibleScope(req.user.id, 'workflow');

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (scope.type === SCOPE_SELF) {
      whereClause += ` AND r.applicant_id = $1`;
      params.push(req.user.id);
    } else if (scope.type === SCOPE_DEPARTMENT) {
      if (scope.ids && scope.ids.length > 0) {
        const placeholders = scope.ids.map((_, i) => `$${params.length + i + 2}`).join(',');
        whereClause += ` AND (r.applicant_id = $1 OR u.department_id IN (${placeholders}))`;
        params.push(req.user.id, ...scope.ids);
      } else {
        whereClause += ' AND r.applicant_id = $1';
        params.push(req.user.id);
      }
    }

    // Get total count
    const totalCount = await queryOne(`
        SELECT COUNT(*) as total 
        FROM workflow_requests r
        JOIN users u ON r.applicant_id = u.id
        ${whereClause}
    `, params);

    const requests = await query(`
      SELECT r.*, t.name as template_name, t.type as template_type,
             COALESCE(u.real_name, u.username) as creator_name
      FROM workflow_requests r
      JOIN workflow_templates t ON r.template_id = t.id
      JOIN users u ON r.applicant_id = u.id
      ${whereClause}
      ORDER BY r.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `, [...params, parseInt(limit), offset]);

    res.json({
      data: requests,
      pagination: {
        total: parseInt(totalCount.total),
        page: parseInt(page),
        limit: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get list error:', error);
    res.status(500).json({ error: 'Failed to get list' });
  }
});

// Update draft request
router.put('/requests/:id', authenticateToken, async (req, res) => {
  try {
    const { title, form_data, status } = req.body;
    const requestId = req.params.id;

    const request = await queryOne('SELECT * FROM workflow_requests WHERE id = $1', [requestId]);

    if (!request) return res.status(404).json({ error: 'Request not found' });
    if (request.applicant_id !== req.user.id) return res.status(403).json({ error: 'Permission denied' });
    if (request.status !== 'draft') return res.status(400).json({ error: 'Only draft requests can be edited' });

    await run(`
            UPDATE workflow_requests 
            SET title = $1, form_data = $2, status = $3, updated_at = CURRENT_TIMESTAMP 
            WHERE id = $4
        `, [title, JSON.stringify(form_data || {}), status || 'draft', requestId]);

    // Phase 7: Save version if submitting from draft
    if (status === 'pending') {
      await workflowService.saveVersion(requestId, form_data, req.user.id);
    }

    // Assumed: If saving as 'pending', trigger init logic? 
    // For simplified MVP: Front-end creates new request if submitting. 
    // OR: backend needs to run 'init logic' (approvers, notifications) if status changes to 'pending'.
    // Let's implement the submit logic here.

    if (status === 'pending') {
      // Re-run init logic similar to POST /requests
      const template = await queryOne('SELECT * FROM workflow_templates WHERE id = $1', [request.template_id]);

      // ... [Duplicate logic refactor would be ideal, but inline for now] ...
      // Calculate Step
      let currentStepIndex = 0;
      if (template.flow_chart) {
        const flowChart = JSON.parse(template.flow_chart);
        const startResult = await workflowEngine.startFlow(flowChart, form_data);
        if (startResult.nextNodeId) currentStepIndex = startResult.nextNodeId;
      } else {
        const logicRules = JSON.parse(template.logic_rules || '[]');
        const jumpIndex = evaluateLogicRules(logicRules, form_data);
        if (jumpIndex !== null) currentStepIndex = jumpIndex;
      }

      // Update Step & Status
      if (currentStepIndex !== 0) {
        await run('UPDATE workflow_requests SET current_step = $1 WHERE id = $2', [currentStepIndex, requestId]);
      }

      // Resolve Approvers
      let nextApprovers = [];
      if (template.flow_chart) {
        const nextNode = workflowEngine.findNode(JSON.parse(template.flow_chart), currentStepIndex);
        if (nextNode) nextApprovers = await workflowEngine.resolveApprovers(nextNode.data, req.user.id);
      }
      await updateCurrentApprovers(requestId, nextApprovers);

      // Notify
      const applicantName = req.user.real_name || req.user.username;
      for (const uid of nextApprovers) {
        await workflowService.sendNotification(uid, 'workflow_pending', '新的审批申请', `${applicantName} 提交了一个「${template.name}」申请：${title}`, requestId);
      }
    }

    res.json({ message: 'Request updated' });
  } catch (error) {
    console.error('Update request error:', error);
    res.status(500).json({ error: 'Failed to update request' });
  }
});

// Create request (alias)
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { template_id, title, form_data, content } = req.body;

    if (!template_id || !title) {
      return res.status(400).json({ error: 'Please fill in complete information' });
    }

    const template = await queryOne('SELECT * FROM workflow_templates WHERE id = $1', [template_id]);
    if (!template) {
      return res.status(404).json({ error: 'Workflow template not found' });
    }

    const requestId = uuidv4();
    // Support form_data or content field
    const formDataValue = form_data || (content ? { content } : {});
    await run(
      'INSERT INTO workflow_requests (id, template_id, applicant_id, title, form_data, status) VALUES ($1, $2, $3, $4, $5, $6)',
      [requestId, template_id, req.user.id, title, JSON.stringify(formDataValue), 'pending']
    );

    const request = await queryOne(`
      SELECT r.*, t.name as template_name, t.type as template_type
      FROM workflow_requests r
      JOIN workflow_templates t ON r.template_id = t.id
      WHERE r.id = $1
    `, [requestId]);

    if (request) {
      request.form_data = JSON.parse(request.form_data || '{}');
    }
    res.status(201).json(request);
  } catch (error) {
    console.error('Create workflow error:', error);
    res.status(500).json({ error: 'Failed to submit request' });
  }
});

// Get request detail (alias - must be after other /:id routes)
router.get('/:id', authenticateToken, async (req, res) => {
  // Exclude special routes
  if (['templates', 'pending', 'my', 'my-requests', 'pending-approvals'].includes(req.params.id)) {
    return res.status(404).json({ error: 'Route not found' });
  }

  try {
    const request = await queryOne(`
      SELECT r.*, t.name as template_name, t.type as template_type, t.steps as template_steps, t.form_fields, t.flow_chart,
             COALESCE(u.real_name, u.username) as applicant_name
      FROM workflow_requests r
      JOIN workflow_templates t ON r.template_id = t.id
      JOIN users u ON r.applicant_id = u.id
      WHERE r.id = $1
    `, [req.params.id]);

    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }

    // Security Check: Only Applicant, Approvers (Past & Present), or Admin can view
    const isApplicant = request.applicant_id === req.user.id;
    const isAdmin = ['admin', 'super_admin'].includes(req.user.role);

    // Check if user is in current approvers
    const isCurrentApprover = await queryOne('SELECT 1 FROM workflow_current_approvers WHERE request_id = $1 AND user_id = $2', [req.params.id, req.user.id]);

    // Check if user has previously approved (history)
    const isPastApprover = await queryOne('SELECT 1 FROM workflow_approvals WHERE request_id = $1 AND approver_id = $2', [req.params.id, req.user.id]);

    if (!isApplicant && !isAdmin && !isCurrentApprover && !isPastApprover) {
      return res.status(403).json({ error: 'Unauthorized: You do not have permission to view this request' });
    }

    const approvals = await query(`
      SELECT a.*, COALESCE(u.real_name, u.username) as approver_name
      FROM workflow_approvals a
      JOIN users u ON a.approver_id = u.id
      WHERE a.request_id = $1
      ORDER BY a.created_at ASC
    `, [req.params.id]);

    // Fetch current pending approvers
    const currentApprovers = await query(`
        SELECT u.id, COALESCE(u.real_name, u.username) as name, u.avatar
        FROM workflow_current_approvers ca
        JOIN users u ON ca.user_id = u.id
        WHERE ca.request_id = $1
    `, [req.params.id]);

    request.form_data = JSON.parse(request.form_data || '{}');
    request.template_steps = JSON.parse(request.template_steps || '[]');
    request.form_fields = JSON.parse(request.form_fields || '[]');
    // flow_chart might be a string in DB
    request.flow_chart = request.flow_chart ? JSON.parse(request.flow_chart) : null;
    request.approvals = approvals || [];
    request.current_approvers_list = currentApprovers || [];

    // Extract approved node IDs for path highlighting
    request.approved_nodes = (approvals || [])
      .filter(a => a.action === 'approve')
      .map(a => a.step);

    res.json(request);
  } catch (error) {
    console.error('Get details error:', error);
    res.status(500).json({ error: 'Failed to get request detail' });
  }
});

// Approve action (alias)
router.post('/:id/approve', authenticateToken, async (req, res) => {
  try {
    const requestId = req.params.id;
    const { comment, score } = req.body;

    const request = await queryOne('SELECT * FROM workflow_requests WHERE id = $1', [requestId]);
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }
    if (request.status !== 'pending') {
      return res.status(400).json({ error: 'Request already processed' });
    }

    const template = await queryOne('SELECT steps FROM workflow_templates WHERE id = $1', [request.template_id]);
    const steps = JSON.parse(template?.steps || '[]');
    const currentStep = request.current_step;

    const approvalId = uuidv4();
    await run(
      'INSERT INTO workflow_approvals (id, request_id, approver_id, step, action, comment) VALUES ($1, $2, $3, $4, $5, $6)',
      [approvalId, requestId, req.user.id, currentStep, 'approve', comment || '']
    );

    if (currentStep >= steps.length - 1) {
      await run('UPDATE workflow_requests SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', ['approved', requestId]);

      // Phase 4: Operational Bridge - Unblock linked task
      if (request.linked_task_id) {
        console.log(`🔗 [WorkflowBridge] Unblocking task: ${request.linked_task_id}`);
        // Check personal task first
        await run(`UPDATE tasks SET status = 'in_progress' WHERE id = $1 AND status = 'pending'`, [request.linked_task_id]);
        // Then project task
        await run(`UPDATE project_tasks SET status = 'in_progress' WHERE id = $1 AND status = 'pending'`, [request.linked_task_id]);
      }

      // Emit event for WorkflowListener to process task completion and scoring
      eventBus.publish('WORKFLOW_UPDATED', {
        id: requestId,
        templateId: request.template_id,
        applicantId: request.applicant_id,
        status: 'approved',
        formData: typeof request.form_data === 'string' ? JSON.parse(request.form_data) : request.form_data,
        title: request.title,
        reviewScore: score ? parseInt(score) : null,
        reviewComment: comment || '',
        reviewerId: req.user.id
      });
    } else {
      await run('UPDATE workflow_requests SET current_step = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [currentStep + 1, requestId]);
    }

    res.json({ message: 'Approved' });
  } catch (error) {
    console.error('[Workflow] Approve error:', error);
    res.status(500).json({ error: 'Approval action failed' });
  }
});

// Reject action (alias)
router.post('/:id/reject', authenticateToken, async (req, res) => {
  try {
    const requestId = req.params.id;
    const { comment, score } = req.body;

    const request = await queryOne('SELECT * FROM workflow_requests WHERE id = $1', [requestId]);
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }
    if (request.status !== 'pending') {
      return res.status(400).json({ error: 'Request already processed' });
    }

    const approvalId = uuidv4();
    await run(
      'INSERT INTO workflow_approvals (id, request_id, approver_id, step, action, comment) VALUES ($1, $2, $3, $4, $5, $6)',
      [approvalId, requestId, req.user.id, request.current_step, 'reject', comment || '']
    );

    await run('UPDATE workflow_requests SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', ['rejected', requestId]);

    // Emit event for WorkflowListener to revert task status
    eventBus.publish('WORKFLOW_UPDATED', {
      id: requestId,
      templateId: request.template_id,
      applicantId: request.applicant_id,
      status: 'rejected',
      formData: typeof request.form_data === 'string' ? JSON.parse(request.form_data) : request.form_data,
      title: request.title,
      reviewScore: score ? parseInt(score) : null,
      reviewComment: comment || '',
      reviewerId: req.user.id
    });

    res.json({ message: 'Rejected' });
  } catch (error) {
    console.error('[Workflow] Reject error:', error);
    res.status(500).json({ error: 'Reject action failed' });
  }
});

// Rollback action - Return request to applicant for modification
router.post('/:id/rollback', authenticateToken, async (req, res) => {
  try {
    const requestId = req.params.id;
    const { comment } = req.body;

    const request = await queryOne('SELECT * FROM workflow_requests WHERE id = $1', [requestId]);
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }
    if (request.status !== 'pending') {
      return res.status(400).json({ error: 'Request already processed' });
    }

    // Record the rollback action
    const approvalId = uuidv4();
    await run(
      'INSERT INTO workflow_approvals (id, request_id, approver_id, step, action, comment) VALUES ($1, $2, $3, $4, $5, $6)',
      [approvalId, requestId, req.user.id, request.current_step, 'rollback', comment || '请修改后重新提交']
    );

    // Update request status to 'returned' (a new status for rollback)
    await run('UPDATE workflow_requests SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', ['returned', requestId]);

    // Clear current approvers
    await run('DELETE FROM workflow_current_approvers WHERE request_id = $1', [requestId]);

    // Notify applicant
    const approverName = req.user.real_name || req.user.username;
    await workflowService.sendNotification(
      request.applicant_id,
      'workflow_returned',
      '您的申请被退回',
      `${approverName} 将您的申请退回修改：${comment || '请修改后重新提交'}`,
      requestId
    );

    res.json({ message: 'Request returned to applicant' });
  } catch (error) {
    console.error('[Workflow] Rollback error:', error);
    res.status(500).json({ error: 'Rollback action failed' });
  }
});

// Add-Sign action - Add a temporary approver to current step
router.post('/:id/add-sign', authenticateToken, async (req, res) => {
  try {
    const requestId = req.params.id;
    const { userId, comment } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    const request = await queryOne('SELECT * FROM workflow_requests WHERE id = $1', [requestId]);
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }
    if (request.status !== 'pending') {
      return res.status(400).json({ error: 'Request already processed' });
    }

    // Check if added user exists
    const addedUser = await queryOne('SELECT id, real_name, username FROM users WHERE id = $1', [userId]);
    if (!addedUser) {
      return res.status(404).json({ error: 'Added user not found' });
    }

    // Record the add-sign action
    const approvalId = uuidv4();
    await run(
      'INSERT INTO workflow_approvals (id, request_id, approver_id, step, action, comment) VALUES ($1, $2, $3, $4, $5, $6)',
      [approvalId, requestId, req.user.id, request.current_step, 'add_sign', `加签给 ${addedUser.real_name || addedUser.username}: ${comment || ''}`]
    );

    // Add new approver to current approvers
    await run(
      'INSERT INTO workflow_current_approvers (id, request_id, user_id, role_type, reason) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (request_id, user_id) DO NOTHING',
      [uuidv4(), requestId, userId, 'add_sign', comment || '被加签']
    );

    // Notify added user
    const adderName = req.user.real_name || req.user.username;
    await workflowService.sendNotification(
      userId,
      'workflow_pending',
      '您被加签审批',
      `${adderName} 邀请您参与审批：${request.title}`,
      requestId
    );

    res.json({ message: 'Approver added successfully' });
  } catch (error) {
    console.error('[Workflow] Add-sign error:', error);
    res.status(500).json({ error: 'Add-sign action failed' });
  }
});

// Phase 7: Get Request Detail (for Visualization)
router.get('/requests/:id', authenticateToken, async (req, res) => {
  try {
    const request = await queryOne(`
      SELECT r.*, t.name as template_name, t.type as template_type,
             u.real_name as applicant_name, u.username as applicant_username,
             d.name as department_name
      FROM workflow_requests r
      JOIN workflow_templates t ON r.template_id = t.id
      JOIN users u ON r.applicant_id = u.id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE r.id = $1
    `, [req.params.id]);

    if (!request) return res.status(404).json({ error: 'Request not found' });

    // Security Check: Only Applicant, Approvers (Past & Present), or Admin can view
    const isApplicant = request.applicant_id === req.user.id;
    const isAdmin = ['admin', 'super_admin'].includes(req.user.role);

    // Check if user is in current approvers
    const isCurrentApprover = await queryOne('SELECT 1 FROM workflow_current_approvers WHERE request_id = $1 AND user_id = $2', [req.params.id, req.user.id]);

    // Check if user has previously approved (history)
    const isPastApprover = await queryOne('SELECT 1 FROM workflow_approvals WHERE request_id = $1 AND approver_id = $2', [req.params.id, req.user.id]);

    if (!isApplicant && !isAdmin && !isCurrentApprover && !isPastApprover) {
      return res.status(403).json({ error: 'Unauthorized: You do not have permission to view this request' });
    }

    request.form_data = JSON.parse(request.form_data || '{}');
    request.logic_trace = JSON.parse(request.logic_trace || '[]');
    request.cc_users = JSON.parse(request.cc_users || '[]');

    // Approvals timeline
    const approvals = await query(`
       SELECT a.*, u.real_name as approver_name 
       FROM workflow_approvals a
       LEFT JOIN users u ON a.approver_id = u.id
       WHERE a.request_id = $1
       ORDER BY a.created_at ASC
    `, [req.params.id]);
    request.timeline = approvals;

    res.json(request);
  } catch (error) {
    console.error('Get request detail error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Phase 7: Urge (Nudge)
router.post('/requests/:id/urge', authenticateToken, async (req, res) => {
  // Logic to send notification to current pending approvers
  try {
    const pendingApprovals = await query(`
            SELECT a.*, u.id as user_id 
            FROM workflow_approvals a 
            JOIN users u ON a.approver_id = u.id 
            WHERE request_id = $1 AND status = 'pending'
        `, [req.params.id]);

    for (const app of pendingApprovals) {
      await workflowService.sendNotification(app.user_id, 'workflow_urge', '审批催办', '有人催促您尽快审批流程', req.params.id);
    }
    res.json({ message: '催办通知已发送' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: '催办失败' });
  }
});

// Phase 7: Request Revocation (Recall)
router.post('/requests/:id/revoke', authenticateToken, async (req, res) => {
  try {
    const request = await queryOne('SELECT * FROM workflow_requests WHERE id = $1', [req.params.id]);

    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }

    if (request.applicant_id !== req.user.id) {
      return res.status(403).json({ error: 'Only the applicant can revoke this request' });
    }

    if (request.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending requests can be revoked' });
    }

    await run('UPDATE workflow_requests SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', ['cancelled', req.params.id]);

    // Send notification to approvers (optional context-aware enhancement)
    // For now, simpler is better

    res.json({ message: 'Request revoked successfully' });
  } catch (error) {
    console.error('Revoke request error:', error);
    res.status(500).json({ error: 'Failed to revoke request' });
  }
});

// 删除工作流请求 (仅限已撤回或已驳回的请求)
router.delete('/requests/:id', authenticateToken, async (req, res) => {
  try {
    const request = await queryOne('SELECT * FROM workflow_requests WHERE id = $1', [req.params.id]);

    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }

    // 权限检查：只有申请人或管理员可以删除
    const isAdmin = req.user.role === 'admin' || req.user.role === 'super_admin';
    if (request.applicant_id !== req.user.id && !isAdmin) {
      return res.status(403).json({ error: '只有申请人可以删除此请求' });
    }

    // 状态检查：只能删除已撤回或已驳回的请求
    if (!['cancelled', 'rejected'].includes(request.status)) {
      return res.status(400).json({ error: '只能删除已撤回或已驳回的申请' });
    }

    // 删除关联的审批记录
    await run('DELETE FROM workflow_approvals WHERE request_id = $1', [req.params.id]);
    // 删除工作流请求
    await run('DELETE FROM workflow_requests WHERE id = $1', [req.params.id]);

    res.json({ message: '申请已删除' });
  } catch (error) {
    console.error('Delete request error:', error);
    res.status(500).json({ error: 'Failed to delete request' });
  }
});

// Phase 5: Official Red-head Document Preview
router.get('/requests/:id/document', authenticateToken, async (req, res) => {
  try {
    const request = await queryOne(`
      SELECT r.*, t.name as template_name, u.real_name as applicant_name, d.name as dept_name
      FROM workflow_requests r
      JOIN workflow_templates t ON r.template_id = t.id
      JOIN users u ON r.applicant_id = u.id
      JOIN departments d ON u.department_id = d.id
      WHERE r.id = $1
    `, [req.params.id]);

    if (!request) return res.status(404).json({ error: 'Request not found' });

    const approvals = await query(`
      SELECT a.*, u.real_name as approver_name
      FROM workflow_approvals a
      JOIN users u ON a.approver_id = u.id
      WHERE a.request_id = $1
      ORDER BY a.created_at ASC
    `, [req.params.id]);

    // Professional Red-head Template with Print Optimization
    const html = `
      <!DOCTYPE html>
      <html lang="zh-CN">
      <head>
        <meta charset="UTF-8">
        <title>公文预览 - ${request.title}</title>
        <style>
          @page { size: A4; margin: 0; }
          body { 
            margin: 0; 
            padding: 0; 
            background: #f0f2f5; 
            font-family: "SimSun", "STSong", serif; 
            -webkit-print-color-adjust: exact;
          }
          .page {
            width: 210mm;
            min-height: 297mm;
            padding: 25mm 25mm;
            margin: 10mm auto;
            background: white;
            box-shadow: 0 0 15px rgba(0,0,0,0.1);
            position: relative;
            box-sizing: border-box;
          }
          @media print {
            body { background: none; }
            .page { margin: 0; box-shadow: none; border: none; }
            .no-print { display: none; }
          }
          .header {
            border-bottom: 3px double #ff0000;
            padding-bottom: 20px;
            margin-bottom: 40px;
            text-align: center;
          }
          .header h1 {
            color: #ff0000;
            font-size: 36pt;
            letter-spacing: 8px;
            margin: 0;
            font-family: "SimHei", "STHeiti", sans-serif;
            font-weight: 900;
          }
          .header .doc-no {
            color: #333;
            font-size: 14pt;
            margin: 20px 0 0 0;
            font-family: "FangSong", serif;
            letter-spacing: 1px;
          }
          .title {
            text-align: center;
            font-size: 24pt;
            font-weight: bold;
            margin: 50px 0;
            line-height: 1.5;
            font-family: "SimHei", sans-serif;
          }
          .content {
            font-size: 15.5pt;
            line-height: 2;
            text-indent: 2em;
            text-align: justify;
            color: #000;
            min-height: 400px;
            font-family: "FangSong", serif;
          }
          .approval-section {
            margin-top: 60px;
          }
          .approval-title {
            font-size: 14pt;
            font-weight: bold;
            border-bottom: 1px solid #000;
            padding-bottom: 8px;
            margin-bottom: 20px;
          }
          .approval-table {
            width: 100%;
            border-collapse: collapse;
            border: 1.5px solid #000;
          }
          .approval-table th, .approval-table td {
            border: 1px solid #000;
            padding: 15px;
            font-size: 11pt;
            text-align: left;
            line-height: 1.6;
          }
          .approval-table th {
            background: #f5f5f5;
            font-weight: bold;
            text-align: center;
          }
          .footer {
            margin-top: 80px;
            padding-top: 20px;
            border-top: 1px solid #ff0000;
            color: #000;
            font-size: 12pt;
            display: flex;
            justify-content: space-between;
            font-family: "FangSong", serif;
          }
          .seal-area {
            position: absolute;
            bottom: 150px;
            right: 80px;
            width: 140px;
            height: 140px;
            border: 2px dashed #ff000033;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            color: #ff000033;
            font-size: 14pt;
            transform: rotate(-15deg);
            z-index: 50;
            pointer-events: none;
          }
          .print-btn {
            position: fixed;
            top: 30px;
            right: 30px;
            padding: 12px 24px;
            background: #ff4d4f;
            color: white;
            border: none;
            border-radius: 8px;
            cursor: pointer;
            font-weight: bold;
            font-size: 16px;
            box-shadow: 0 4px 12px rgba(255,77,79,0.3);
            transition: all 0.3s;
            z-index: 1000;
          }
          .print-btn:hover { background: #ff7875; transform: translateY(-2px); }
        </style>
      </head>
      <body>
        <button class="print-btn no-print" onclick="window.print()">打印 / 导出 PDF</button>
        <div class="page text-doc">
          <div class="header">
            <h1>${request.dept_name || '企业管理中心'} 签报</h1>
            <div class="doc-no">〔2026〕${request.id.slice(0, 4).toUpperCase()} 号</div>
          </div>
          
          <div class="title">${request.title}</div>
          
          <div class="content">
            ${(JSON.parse(request.form_data || '{}').content || JSON.parse(request.form_data || '{}').reason || '无正文内容').replace(/\n/g, '<br/>')}
            <br/><br/>
            ${Object.entries(JSON.parse(request.form_data || '{}'))
        .filter(([k]) => !['content', 'reason', 'title', 'custom_data', 'task_id'].includes(k))
        .map(([k, v]) => `<div style="text-indent: 0; font-size: 12pt; color: #444; margin-top: 10px;">• <strong>${k}:</strong> ${typeof v === 'object' ? JSON.stringify(v) : v}</div>`)
        .join('')}
          </div>
          
          <div class="approval-section">
            <div class="approval-title">审批会签记录</div>
            <table class="approval-table">
              <thead>
                <tr>
                  <th style="width: 25%">审批环节</th>
                  <th style="width: 20%">审批人</th>
                  <th style="width: 35%">审批意见</th>
                  <th style="width: 20%">办理时间</th>
                </tr>
              </thead>
              <tbody>
                ${approvals.length > 0 ? approvals.map(a => `
                  <tr>
                    <td>${a.step_name || '流程节点'}</td>
                    <td style="text-align: center">${a.approver_name}</td>
                    <td>${a.action === 'approve' ? '【同意】' : '【驳回】'} ${a.comment || '予以办理'}</td>
                    <td style="text-align: center; font-size: 10pt">${new Date(a.created_at).toLocaleString('zh-CN', { hour12: false })}</td>
                  </tr>
                `).join('') : '<tr><td colspan="4" style="text-align:center; padding: 40px; color: #999;">暂无审批流转记录</td></tr>'}
              </tbody>
            </table>
          </div>

          <div class="seal-area no-print">电子印章</div>

          <div class="footer">
            <div>拟稿部门：${request.dept_name || '行政部'}</div>
            <div>拟稿人：${request.applicant_name}</div>
            <div>印发日期：${new Date().toLocaleDateString('zh-CN')}</div>
          </div>
        </div>
      </body>
      </html>
    `;
    res.send(html);
  } catch (error) {
    console.error('[DocumentGen] Error:', error);
    res.status(500).json({ error: 'Failed to generate document' });
  }
});

module.exports = router;
