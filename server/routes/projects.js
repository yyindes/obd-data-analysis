const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../db');
const { authenticateToken, isAdmin, requirePermission } = require('../middleware/auth');
const projectService = require('../services/projectService');
const eventBus = require('../services/eventBus');

const router = express.Router();

// ============ Project Status Config ============
const PROJECT_STATUS = {
  planning: { label: 'Planning', color: 'bg-gray-100 text-gray-700' },
  in_progress: { label: 'In Progress', color: 'bg-blue-100 text-blue-700' },
  on_hold: { label: 'On Hold', color: 'bg-yellow-100 text-yellow-700' },
  completed: { label: 'Completed', color: 'bg-green-100 text-green-700' },
  cancelled: { label: 'Cancelled', color: 'bg-red-100 text-red-700' },
  archived: { label: 'Archived', color: 'bg-purple-100 text-purple-700' }
};

const TASK_STATUS = {
  pending: { label: 'Pending', color: 'bg-gray-100 text-gray-700' },
  in_progress: { label: 'In Progress', color: 'bg-blue-100 text-blue-700' },
  review: { label: 'Review', color: 'bg-yellow-100 text-yellow-700' },
  completed: { label: 'Completed', color: 'bg-green-100 text-green-700' },
  cancelled: { label: 'Cancelled', color: 'bg-red-100 text-red-700' }
};

// ============ Project Stats ============
// ============ Project Stats ============
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    // My projects count
    const myProjectsResult = await queryOne(`
      SELECT COUNT(DISTINCT p.id) as count 
      FROM projects p
      LEFT JOIN project_members pm ON p.id = pm.project_id
      WHERE p.manager_id = $1 OR pm.user_id = $2
    `, [userId, userId]);
    const myProjects = myProjectsResult?.count || 0;

    // Projects count by status
    const byStatus = await query(`
      SELECT status, COUNT(*) as count FROM projects GROUP BY status
    `);

    // My tasks count
    const myTasksResult = await queryOne(`
      SELECT COUNT(*) as count FROM project_tasks 
      WHERE assignee_id = $1 AND status NOT IN ('completed', 'cancelled')
    `, [userId]);
    const myTasks = myTasksResult?.count || 0;

    // Tasks due soon
    const dueSoonResult = await queryOne(`
      SELECT COUNT(*) as count FROM project_tasks 
      WHERE assignee_id = $1 AND status NOT IN ('completed', 'cancelled')
      AND end_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '7 days'
    `, [userId]);
    const dueSoon = dueSoonResult?.count || 0;

    // Overdue tasks
    const overdueResult = await queryOne(`
      SELECT COUNT(*) as count FROM project_tasks 
      WHERE assignee_id = $1 AND status NOT IN ('completed', 'cancelled')
      AND end_date < CURRENT_DATE
    `, [userId]);
    const overdue = overdueResult?.count || 0;

    // My managed projects count
    const myManagedResult = await queryOne(`
      SELECT COUNT(*) as count FROM projects WHERE manager_id = $1
    `, [userId]);
    const myManagedProjects = parseInt(myManagedResult?.count) || 0;

    // My participated projects count (member but not manager)
    const myParticipatedResult = await queryOne(`
      SELECT COUNT(DISTINCT pm.project_id) as count 
      FROM project_members pm
      JOIN projects p ON pm.project_id = p.id
      WHERE pm.user_id = $1 AND p.manager_id != $1
    `, [userId]);
    const myParticipatedProjects = parseInt(myParticipatedResult?.count) || 0;

    res.json({
      myProjects,
      myManagedProjects,
      myParticipatedProjects,
      byStatus: byStatus.reduce((acc, item) => {
        acc[item.status] = item.count;
        return acc;
      }, {}),
      myTasks,
      dueSoon,
      overdue,
      statusConfig: PROJECT_STATUS,
      taskStatusConfig: TASK_STATUS
    });
  } catch (error) {
    console.error('Get project stats error:', error);
    res.status(500).json({ error: 'Failed to get project stats' });
  }
});

// ============ Project CRUD ============

// Get projects list
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { status, search, my_projects, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const userId = req.user.id;

    let whereClause = 'WHERE 1=1';
    const params = [];

    // DATA SCOPING
    const { getAccessibleScope, SCOPE_ALL, SCOPE_DEPARTMENT, SCOPE_SELF } = require('../services/permissionService');
    const scope = await getAccessibleScope(userId, 'project');

    if (scope.type !== SCOPE_ALL) {
      // If restricted, only show allowed projects
      // 1. Projects I manage or am a member of (Base Access)
      let accessCondition = `(p.manager_id = $${params.length + 1} OR pm.user_id = $${params.length + 2})`;
      const accessParams = [userId, userId];

      // 2. Projects in my managed departments
      if (scope.type === SCOPE_DEPARTMENT && scope.ids && scope.ids.length > 0) {
        const placeholders = scope.ids.map((_, i) => `$${params.length + 3 + i}`).join(',');
        // Extended Access: Base Access OR Projects in Managed Departments
        accessCondition += ` OR p.department_id IN (${placeholders})`;
        accessParams.push(...scope.ids);
      }

      whereClause += ` AND (${accessCondition})`;
      params.push(...accessParams);
    }

    if (status) {
      whereClause += ` AND p.status = $${params.length + 1}`;
      params.push(status);
    }

    if (search) {
      whereClause += ` AND (p.name ILIKE $${params.length + 1} OR p.code ILIKE $${params.length + 2} OR p.description ILIKE $${params.length + 3})`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }

    if (my_projects === 'true') {
      const idx1 = params.length + 1;
      const idx2 = params.length + 2;
      whereClause += ` AND (p.manager_id = $${idx1} OR pm.user_id = $${idx2})`;
      params.push(userId, userId);
    }

    // Role filter: manager = I manage, member = I participate but don't manage
    const { role_filter } = req.query;
    if (role_filter === 'manager') {
      whereClause += ` AND p.manager_id = $${params.length + 1}`;
      params.push(userId);
    } else if (role_filter === 'member') {
      whereClause += ` AND pm.user_id = $${params.length + 1} AND p.manager_id != $${params.length + 2}`;
      params.push(userId, userId);
    }

    // Count Query: Uses exactly the params constructed so far
    const countSql = `
      SELECT COUNT(DISTINCT p.id) as total 
      FROM projects p
      LEFT JOIN project_members pm ON p.id = pm.project_id
      ${whereClause}
    `;
    const countResult = await queryOne(countSql, params);
    const total = countResult?.total || 0;

    // Main Query
    // We need to add userId to params for the is_member check in SELECT clause
    const mainParams = [...params];
    const userIdParamIdx = mainParams.length + 1;
    mainParams.push(userId); // Add userId for is_member check

    const sql = `
      SELECT DISTINCT p.*, 
             u.real_name as manager_name,
             d.name as department_name,
             (SELECT COUNT(*) FROM project_tasks WHERE project_id = p.id) as task_count,
             (SELECT COUNT(*) FROM project_tasks WHERE project_id = p.id AND status = 'completed') as completed_task_count,
             (SELECT COUNT(*) FROM project_members WHERE project_id = p.id) as member_count,
             CASE WHEN EXISTS(SELECT 1 FROM project_members WHERE project_id = p.id AND user_id = $${userIdParamIdx}) OR p.manager_id = $${userIdParamIdx} THEN 1 ELSE 0 END as is_member
      FROM projects p
      LEFT JOIN users u ON p.manager_id = u.id
      LEFT JOIN departments d ON p.department_id = d.id
      LEFT JOIN project_members pm ON p.id = pm.project_id
      ${whereClause}
      ORDER BY p.created_at DESC
      LIMIT $${mainParams.length + 1} OFFSET $${mainParams.length + 2}
    `;

    // params for main query: [...params, userId, limit, offset]
    const result = await query(sql, [...mainParams, parseInt(limit), offset]);

    res.json({
      data: result,
      pagination: { page: parseInt(page), limit: parseInt(limit), total, totalPages: Math.ceil(total / parseInt(limit)) }
    });
  } catch (error) {
    console.error('Get projects error:', error.message);
    console.error('Error details:', { code: error.code, detail: error.detail, hint: error.hint, position: error.position });
    console.error('Stack:', error.stack);
    res.status(500).json({ error: 'Failed to get projects' });
  }
});

// Get project details
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const projectId = req.params.id;

    const project = await queryOne(`
      SELECT p.*, 
             u.real_name as manager_name,
             d.name as department_name,
             creator.real_name as creator_name
      FROM projects p
      LEFT JOIN users u ON p.manager_id = u.id
      LEFT JOIN departments d ON p.department_id = d.id
      LEFT JOIN users creator ON p.created_by = creator.id
      WHERE p.id = $1
    `, [projectId]);

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Check permissions
    const { canManageResource } = require('../services/permissionService');
    const hasManageAccess = await canManageResource(userId, project.department_id, project.manager_id);

    // Check membership
    const isMember = await queryOne(
      'SELECT id FROM project_members WHERE project_id = $1 AND user_id = $2',
      [projectId, userId]
    );

    if (!isMember && !hasManageAccess) {
      return res.status(403).json({ error: 'You do not have permission to view this project' });
    }

    // Get project members
    const members = await query(`
      SELECT pm.*, u.real_name, u.avatar, u.position, u.email
      FROM project_members pm
      JOIN users u ON pm.user_id = u.id
      WHERE pm.project_id = $1
      ORDER BY pm.role DESC, pm.join_date ASC
    `, [projectId]);

    // Get task stats
    const taskStats = await queryOne(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending
      FROM project_tasks WHERE project_id = $1
    `, [projectId]);

    // Get milestones
    const milestones = await query(`
      SELECT * FROM project_milestones 
      WHERE project_id = $1 
      ORDER BY due_date ASC
    `, [projectId]);

    // [NEW] Finance Stats (Project Costing)
    const financeStats = await queryOne(`
        SELECT COALESCE(SUM(amount), 0) as total_expenses 
        FROM expenses 
        WHERE project_id = $1 AND status = 'approved'
    `, [projectId]);

    const totalExpenses = parseFloat(financeStats?.total_expenses || 0);
    const budget = parseFloat(project.budget || 0);

    // [NEW] Risk Analysis
    const riskService = require('../services/riskService');
    const riskAnalysis = await riskService.calculateProjectRisk(projectId);
    const dependencyRisk = await riskService.calculateDependencyRisk(projectId);

    res.json({
      ...project,
      members,
      taskStats,
      milestones,
      finance: {
        totalExpenses,
        budget,
        usageRate: budget > 0 ? ((totalExpenses / budget) * 100).toFixed(1) : 0,
        currency: 'CNY'
      },
      risk: {
        score: riskAnalysis?.score || 0,
        level: (riskAnalysis?.score || 0) > 1.2 ? 'high' : (riskAnalysis?.score || 0) > 0.8 ? 'medium' : 'low',
        dependencyRisk: dependencyRisk || 0,
        warnings: (riskAnalysis?.score || 0) > 1.2 ? ['Build deadline risk detected', 'Capacity exceeded'] : []
      }
    });
  } catch (error) {
    console.error('Get project error:', error);
    res.status(500).json({ error: 'Failed to get project details' });
  }
});

// Create project
router.post('/', authenticateToken, requirePermission('project:create'), async (req, res) => {
  try {
    const {
      name, code, description, status, priority, type,
      start_date, end_date, budget, manager_id, department_id,
      cover_image, tags, members
    } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Project name cannot be empty' });
    }

    // Check if code is unique
    if (code) {
      const existing = await queryOne('SELECT id FROM projects WHERE code = $1', [code]);
      if (existing) {
        return res.status(400).json({ error: 'Project code already exists' });
      }
    }

    const id = uuidv4();
    const projectCode = code || `PRJ-${Date.now().toString(36).toUpperCase()}`;

    await run(`
      INSERT INTO projects (
        id, name, code, description, status, priority, type,
        start_date, end_date, budget, manager_id, department_id,
        cover_image, tags, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
    `, [
      id, name, projectCode, description || '', status || 'planning',
      priority || 'medium', type || 'internal',
      start_date || null, end_date || null, budget || 0,
      manager_id || req.user.id, department_id || null,
      cover_image || '', tags || '', req.user.id
    ]);

    // Add project manager
    const managerId = manager_id || req.user.id;
    await run(`
      INSERT INTO project_members (id, project_id, user_id, role)
      VALUES ($1, $2, $3, 'manager')
    `, [uuidv4(), id, managerId]);

    // Add other members
    if (members && Array.isArray(members)) {
      for (const memberId of members) {
        if (memberId !== managerId) {
          await run(`
            INSERT INTO project_members (id, project_id, user_id, role)
            VALUES ($1, $2, $3, 'member')
          `, [uuidv4(), id, memberId]);
        }
      }
    }

    // Log activity
    await run(`
      INSERT INTO project_activities (id, project_id, user_id, action, details)
      VALUES ($1, $2, $3, 'create_project', $4)
    `, [uuidv4(), id, req.user.id, JSON.stringify({ name })]);

    const project = await queryOne('SELECT * FROM projects WHERE id = $1', [id]);
    res.status(201).json(project);
  } catch (error) {
    console.error('Create project error:', error);
    res.status(500).json({ error: 'Failed to create project' });
  }
});

// Update project
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const projectId = req.params.id;
    const {
      name, code, description, status, priority, type,
      start_date, end_date, actual_start_date, actual_end_date,
      progress, budget, actual_cost, manager_id, department_id,
      cover_image, tags
    } = req.body;

    const existing = await queryOne('SELECT * FROM projects WHERE id = $1', [projectId]);
    if (!existing) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Permission check
    const { canManageResource } = require('../services/permissionService');
    const canManage = await canManageResource(req.user.id, existing.department_id, existing.manager_id);

    if (!canManage) {
      return res.status(403).json({ error: 'No permission to edit this project' });
    }

    const updates = [];
    const params = [];

    if (name) { updates.push(`name = $${params.length + 1}`); params.push(name); }
    if (code !== undefined) { updates.push(`code = $${params.length + 1}`); params.push(code); }
    if (description !== undefined) { updates.push(`description = $${params.length + 1}`); params.push(description); }
    if (status) { updates.push(`status = $${params.length + 1}`); params.push(status); }
    if (priority) { updates.push(`priority = $${params.length + 1}`); params.push(priority); }
    if (type) { updates.push(`type = $${params.length + 1}`); params.push(type); }
    if (start_date !== undefined) { updates.push(`start_date = $${params.length + 1}`); params.push(start_date); }
    if (end_date !== undefined) { updates.push(`end_date = $${params.length + 1}`); params.push(end_date); }
    if (actual_start_date !== undefined) { updates.push(`actual_start_date = $${params.length + 1}`); params.push(actual_start_date); }
    if (actual_end_date !== undefined) { updates.push(`actual_end_date = $${params.length + 1}`); params.push(actual_end_date); }
    if (progress !== undefined) { updates.push(`progress = $${params.length + 1}`); params.push(progress); }
    if (budget !== undefined) { updates.push(`budget = $${params.length + 1}`); params.push(budget); }
    if (actual_cost !== undefined) { updates.push(`actual_cost = $${params.length + 1}`); params.push(actual_cost); }
    if (manager_id !== undefined) { updates.push(`manager_id = $${params.length + 1}`); params.push(manager_id); }
    if (department_id !== undefined) { updates.push(`department_id = $${params.length + 1}`); params.push(department_id); }
    if (cover_image !== undefined) { updates.push(`cover_image = $${params.length + 1}`); params.push(cover_image); }
    if (tags !== undefined) { updates.push(`tags = $${params.length + 1}`); params.push(tags); }

    if (updates.length > 0) {
      updates.push('updated_at = CURRENT_TIMESTAMP');
      params.push(projectId);
      await run(`UPDATE projects SET ${updates.join(', ')} WHERE id = $${params.length}`, params);
    }

    // Log status change
    if (status && status !== existing.status) {
      await run(`
        INSERT INTO project_activities (id, project_id, user_id, action, details)
        VALUES ($1, $2, $3, 'status_change', $4)
      `, [uuidv4(), projectId, req.user.id, JSON.stringify({ from: existing.status, to: status })]);

      // Emit Event for Governance
      eventBus.publish('PROJECT_STATUS_CHANGED', {
        projectId,
        oldStatus: existing.status,
        newStatus: status,
        userId: req.user.id,
        project: existing
      });
    }

    const project = await queryOne('SELECT * FROM projects WHERE id = $1', [projectId]);
    res.json(project);
  } catch (error) {
    console.error('Update project error:', error);
    res.status(500).json({ error: 'Failed to update project' });
  }
});

// Delete project
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const projectId = req.params.id;

    // Check if user is admin or project manager
    // Check permission
    const project = await queryOne('SELECT manager_id, department_id FROM projects WHERE id = $1', [projectId]);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    const { canManageResource } = require('../services/permissionService');
    const canManage = await canManageResource(req.user.id, project.department_id, project.manager_id);

    if (!canManage) {
      return res.status(403).json({ error: 'You do not have permission to delete project' });
    }

    // Delete related data
    await run('DELETE FROM project_activities WHERE project_id = $1', [projectId]);
    await run('DELETE FROM project_comments WHERE project_id = $1', [projectId]);
    await run('DELETE FROM project_costs WHERE project_id = $1', [projectId]);
    await run('DELETE FROM project_risks WHERE project_id = $1', [projectId]);
    await run('DELETE FROM project_documents WHERE project_id = $1', [projectId]);
    await run('DELETE FROM project_tasks WHERE project_id = $1', [projectId]);
    await run('DELETE FROM project_milestones WHERE project_id = $1', [projectId]);
    await run('DELETE FROM project_members WHERE project_id = $1', [projectId]);
    await run('DELETE FROM project_changes WHERE project_id = $1', [projectId]);
    await run('DELETE FROM projects WHERE id = $1', [projectId]);

    res.json({ message: 'Project deleted' });
  } catch (error) {
    console.error('Delete project error:', error);
    res.status(500).json({ error: 'Failed to delete project' });
  }
});

// ============ Project Members ============

// Get project members
router.get('/:id/members', authenticateToken, async (req, res) => {
  try {
    const members = await query(`
      SELECT pm.*, u.real_name, u.avatar, u.position, u.email, u.phone,
             d.name as department_name
      FROM project_members pm
      JOIN users u ON pm.user_id = u.id
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE pm.project_id = $1
      ORDER BY pm.sort_order ASC, pm.role DESC, pm.join_date ASC
    `, [req.params.id]);
    res.json(members);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get members' });
  }
});

// Add project member
router.post('/:id/members', authenticateToken, async (req, res) => {
  try {
    const { user_id, role, workload } = req.body;
    if (!user_id) {
      return res.status(400).json({ error: 'Select a user' });
    }

    // Check if user is already a member
    const existing = await queryOne(
      'SELECT id FROM project_members WHERE project_id = $1 AND user_id = $2',
      [req.params.id, user_id]
    );
    if (existing) {
      return res.status(400).json({ error: 'User is already a member' });
    }

    const id = uuidv4();
    await run(`
      INSERT INTO project_members (id, project_id, user_id, role, workload)
      VALUES ($1, $2, $3, $4, $5)
    `, [id, req.params.id, user_id, role || 'member', workload || 100]);

    // Log activity
    const user = await queryOne('SELECT real_name FROM users WHERE id = $1', [user_id]);
    await run(`
      INSERT INTO project_activities (id, project_id, user_id, action, target_type, target_id, details)
      VALUES ($1, $2, $3, 'add_member', 'member', $4, $5)
    `, [uuidv4(), req.params.id, req.user.id, id, JSON.stringify({ name: user?.real_name })]);

    const member = await queryOne(`
      SELECT pm.*, u.real_name, u.avatar, u.position
      FROM project_members pm
      JOIN users u ON pm.user_id = u.id
      WHERE pm.id = $1
    `, [id]);
    res.status(201).json(member);
  } catch (error) {
    console.error('Add member error:', error);
    res.status(500).json({ error: 'Failed to add member' });
  }
});

// Remove project member
router.delete('/:id/members/:memberId', authenticateToken, async (req, res) => {
  try {
    const member = await queryOne('SELECT * FROM project_members WHERE id = $1', [req.params.memberId]);
    if (!member) {
      return res.status(404).json({ error: 'Member not found' });
    }
    if (member.role === 'manager') {
      return res.status(400).json({ error: 'Cannot remove project manager' });
    }

    await run('DELETE FROM project_members WHERE id = $1', [req.params.memberId]);
    res.json({ message: 'Member removed' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to remove member' });
  }
});

// Update member order (drag-and-drop sorting)
router.put('/:id/members/order', authenticateToken, async (req, res) => {
  try {
    const { memberIds } = req.body;
    const projectId = req.params.id;

    if (!Array.isArray(memberIds) || memberIds.length === 0) {
      return res.status(400).json({ error: 'memberIds array is required' });
    }

    // Check permission: only project manager or admin can reorder
    const project = await queryOne('SELECT manager_id FROM projects WHERE id = $1', [projectId]);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    if (project.manager_id !== req.user.id && req.user.role !== 'admin' && req.user.role !== 'superadmin') {
      return res.status(403).json({ error: 'Only project manager or admin can reorder members' });
    }

    // Update sort_order for each member
    for (let i = 0; i < memberIds.length; i++) {
      await run(
        'UPDATE project_members SET sort_order = $1 WHERE id = $2 AND project_id = $3',
        [i, memberIds[i], projectId]
      );
    }

    res.json({ message: 'Member order updated', count: memberIds.length });
  } catch (error) {
    console.error('Update member order error:', error);
    res.status(500).json({ error: 'Failed to update member order' });
  }
});

// ============ Project Tasks ============

// Get project tasks
router.get('/:id/tasks', authenticateToken, async (req, res) => {
  try {
    const { status, assignee_id, milestone_id } = req.query;

    let whereClause = 'WHERE pt.project_id = $1';
    const params = [req.params.id];

    if (status) {
      whereClause += ` AND pt.status = $${params.length + 1}`;
      params.push(status);
    }
    if (assignee_id) {
      whereClause += ` AND pt.assignee_id = $${params.length + 1}`;
      params.push(assignee_id);
    }
    if (milestone_id) {
      whereClause += ` AND pt.milestone_id = $${params.length + 1}`;
      params.push(milestone_id);
    }

    const tasks = await query(`
      SELECT pt.*, 
             u.real_name as assignee_name, u.avatar as assignee_avatar,
             m.name as milestone_name
      FROM project_tasks pt
      LEFT JOIN users u ON pt.assignee_id = u.id
      LEFT JOIN project_milestones m ON pt.milestone_id = m.id
      ${whereClause}
      ORDER BY pt.sort_order ASC, pt.created_at DESC
    `, params);

    res.json(tasks);
  } catch (error) {
    console.error('Get tasks error:', error);
    res.status(500).json({ error: 'Failed to get tasks' });
  }
});

// Create task
router.post('/:id/tasks', authenticateToken, async (req, res) => {
  try {
    const {
      name, description, status, priority, type, parent_id,
      assignee_id, start_date, end_date, estimated_hours, milestone_id
    } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Task name cannot be empty' });
    }

    const id = uuidv4();
    const maxOrderResult = await queryOne('SELECT MAX(sort_order) as max FROM project_tasks WHERE project_id = $1', [req.params.id]);
    const maxOrder = maxOrderResult?.max || 0;

    await run(`
      INSERT INTO project_tasks (
        id, project_id, parent_id, name, description, status, priority, type,
        assignee_id, start_date, end_date, estimated_hours, milestone_id, sort_order, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
    `, [
      id, req.params.id, parent_id || null, name, description || '',
      status || 'pending', priority || 'medium', type || 'task',
      assignee_id || null, start_date || null, end_date || null,
      estimated_hours || null, milestone_id || null, maxOrder + 1, req.user.id
    ]);

    // Log activity
    await run(`
      INSERT INTO project_activities (id, project_id, user_id, action, target_type, target_id, details)
      VALUES ($1, $2, $3, 'create_task', 'task', $4, $5)
    `, [uuidv4(), req.params.id, req.user.id, id, JSON.stringify({ name })]);

    // Update project progress
    await projectService.updateProjectProgress(req.params.id);

    const task = await queryOne(`
      SELECT pt.*, u.real_name as assignee_name
      FROM project_tasks pt
      LEFT JOIN users u ON pt.assignee_id = u.id
      WHERE pt.id = $1
    `, [id]);

    // Emit Unified Event for Phase 3 (Semantic Linking & Gating)
    eventBus.publish('TASK_CREATED', {
      taskId: id,
      projectId: req.params.id,
      title: task.name,
      description: task.description,
      estimatedHours: task.estimated_hours,
      userId: req.user.id,
      isProjectTask: true
    });

    res.status(201).json(task);
  } catch (error) {
    console.error('Create task error:', error);
    res.status(500).json({ error: 'Failed to create task' });
  }
});

// Update task
router.put('/tasks/:taskId', authenticateToken, async (req, res) => {
  try {
    const taskId = req.params.taskId;
    const {
      name, description, status, priority, type, parent_id,
      assignee_id, start_date, end_date, actual_start_date, actual_end_date,
      estimated_hours, actual_hours, progress, milestone_id, sort_order
    } = req.body;

    const existing = await queryOne('SELECT * FROM project_tasks WHERE id = $1', [taskId]);
    if (!existing) {
      return res.status(404).json({ error: 'Task not found' });
    }

    const updates = [];
    const params = [];

    if (name) { updates.push(`name = $${params.length + 1}`); params.push(name); }
    if (description !== undefined) { updates.push(`description = $${params.length + 1}`); params.push(description); }
    if (status) { updates.push(`status = $${params.length + 1}`); params.push(status); }
    if (priority) { updates.push(`priority = $${params.length + 1}`); params.push(priority); }
    if (type) { updates.push(`type = $${params.length + 1}`); params.push(type); }
    if (parent_id !== undefined) { updates.push(`parent_id = $${params.length + 1}`); params.push(parent_id); }
    if (assignee_id !== undefined) { updates.push(`assignee_id = $${params.length + 1}`); params.push(assignee_id); }
    if (start_date !== undefined) { updates.push(`start_date = $${params.length + 1}`); params.push(start_date); }
    if (end_date !== undefined) { updates.push(`end_date = $${params.length + 1}`); params.push(end_date); }
    if (actual_start_date !== undefined) { updates.push(`actual_start_date = $${params.length + 1}`); params.push(actual_start_date); }
    if (actual_end_date !== undefined) { updates.push(`actual_end_date = $${params.length + 1}`); params.push(actual_end_date); }
    if (estimated_hours !== undefined) { updates.push(`estimated_hours = $${params.length + 1}`); params.push(estimated_hours); }
    if (actual_hours !== undefined) { updates.push(`actual_hours = $${params.length + 1}`); params.push(actual_hours); }
    if (progress !== undefined) { updates.push(`progress = $${params.length + 1}`); params.push(progress); }
    if (milestone_id !== undefined) { updates.push(`milestone_id = $${params.length + 1}`); params.push(milestone_id); }
    if (sort_order !== undefined) { updates.push(`sort_order = $${params.length + 1}`); params.push(sort_order); }

    if (updates.length > 0) {
      updates.push('updated_at = CURRENT_TIMESTAMP');
      params.push(taskId);
      await run(`UPDATE project_tasks SET ${updates.join(', ')} WHERE id = $${params.length}`, params);
    }

    // Log status change
    if (status && status !== existing.status) {
      await run(`
        INSERT INTO project_activities (id, project_id, user_id, action, target_type, target_id, details)
        VALUES ($1, $2, $3, 'task_status_change', 'task', $4, $5)
      `, [uuidv4(), existing.project_id, req.user.id, taskId, JSON.stringify({ from: existing.status, to: status })]);
    }

    // Update project progress
    await projectService.updateProjectProgress(existing.project_id);

    // Evaluate Milestone
    if (existing.milestone_id) {
      await projectService.evaluateMilestoneStatus(existing.milestone_id);
    }


    const task = await queryOne(`
      SELECT pt.*, u.real_name as assignee_name
      FROM project_tasks pt
      LEFT JOIN users u ON pt.assignee_id = u.id
      WHERE pt.id = $1
    `, [taskId]);
    res.json(task);
  } catch (error) {
    console.error('Update task error:', error);
    res.status(500).json({ error: 'Failed to update task' });
  }
});

// Delete task
router.delete('/tasks/:taskId', authenticateToken, async (req, res) => {
  try {
    const task = await queryOne('SELECT project_id FROM project_tasks WHERE id = $1', [req.params.taskId]);
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    await run('DELETE FROM project_tasks WHERE id = $1', [req.params.taskId]);
    await projectService.updateProjectProgress(task.project_id);

    // Evaluate Milestone
    if (task.milestone_id) {
      await projectService.evaluateMilestoneStatus(task.milestone_id);
    }

    res.json({ message: 'Task deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete task' });
  }
});

// ============ Project Milestones =============

// Get milestones
router.get('/:id/milestones', authenticateToken, async (req, res) => {
  try {
    const milestones = await query(`
      SELECT m.*, 
             (SELECT COUNT(*) FROM project_tasks WHERE milestone_id = m.id) as task_count,
             (SELECT COUNT(*) FROM project_tasks WHERE milestone_id = m.id AND status = 'completed') as completed_count
      FROM project_milestones m
      WHERE m.project_id = $1
      ORDER BY m.due_date ASC
    `, [req.params.id]);
    res.json(milestones);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get milestones' });
  }
});

// Create milestone
router.post('/:id/milestones', authenticateToken, async (req, res) => {
  try {
    const { name, description, due_date, deliverables } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Milestone name cannot be empty' });
    }

    const id = uuidv4();
    const maxOrderResult = await queryOne('SELECT MAX(sort_order) as max FROM project_milestones WHERE project_id = $1', [req.params.id]);
    const maxOrder = maxOrderResult?.max || 0;

    await run(`
      INSERT INTO project_milestones (id, project_id, name, description, due_date, deliverables, sort_order, created_by)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    `, [id, req.params.id, name, description || '', due_date || null, deliverables || '', maxOrder + 1, req.user.id]);

    const milestone = await queryOne('SELECT * FROM project_milestones WHERE id = $1', [id]);
    res.status(201).json(milestone);
  } catch (error) {
    console.error('Create milestone error:', error);
    res.status(500).json({ error: 'Failed to create milestone' });
  }
});

// Update milestone
router.put('/milestones/:milestoneId', authenticateToken, async (req, res) => {
  try {
    const { name, description, due_date, actual_date, status, deliverables } = req.body;
    const milestoneId = req.params.milestoneId;

    const existing = await queryOne('SELECT * FROM project_milestones WHERE id = $1', [milestoneId]);
    if (!existing) {
      return res.status(404).json({ error: 'Milestone not found' });
    }

    const updates = [];
    const params = [];

    if (name) { updates.push(`name = $${params.length + 1}`); params.push(name); }
    if (description !== undefined) { updates.push(`description = $${params.length + 1}`); params.push(description); }
    if (due_date !== undefined) { updates.push(`due_date = $${params.length + 1}`); params.push(due_date); }
    if (actual_date !== undefined) { updates.push(`actual_date = $${params.length + 1}`); params.push(actual_date); }
    if (status) { updates.push(`status = $${params.length + 1}`); params.push(status); }
    if (deliverables !== undefined) { updates.push(`deliverables = $${params.length + 1}`); params.push(deliverables); }

    if (updates.length > 0) {
      params.push(milestoneId);
      await run(`UPDATE project_milestones SET ${updates.join(', ')} WHERE id = $${params.length}`, params);

      // Emit Status Change Event
      if (status && status !== existing.status) {
        if (status === 'completed') {
          eventBus.publish('MILESTONE_COMPLETED', {
            projectId: existing.project_id,
            milestoneId,
            userId: req.user.id,
            milestone: { ...existing, status }
          });
        }
      }
    }

    const milestone = await queryOne('SELECT * FROM project_milestones WHERE id = $1', [milestoneId]);
    res.json(milestone);
  } catch (error) {
    console.error('Update milestone error:', error);
    res.status(500).json({ error: 'Failed to update milestone' });
  }
});

// Delete milestone
router.delete('/milestones/:milestoneId', authenticateToken, async (req, res) => {
  try {
    // Update tasks to remove milestone reference
    await run('UPDATE project_tasks SET milestone_id = NULL WHERE milestone_id = $1', [req.params.milestoneId]);
    await run('DELETE FROM project_milestones WHERE id = $1', [req.params.milestoneId]);
    res.json({ message: 'Milestone deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete milestone' });
  }
});

// ============ Project Documents ============

router.get('/:id/documents', authenticateToken, async (req, res) => {
  try {
    const documents = await query(`
      SELECT d.*, u.real_name as uploader_name
      FROM project_documents d
      LEFT JOIN users u ON d.uploaded_by = u.id
      WHERE d.project_id = $1
      ORDER BY d.created_at DESC
    `, [req.params.id]);
    res.json(documents);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get documents' });
  }
});

router.post('/:id/documents', authenticateToken, async (req, res) => {
  try {
    const { name, description, file_url, file_size, file_type, category } = req.body;
    if (!name || !file_url) {
      return res.status(400).json({ error: 'Document name and file URL cannot be empty' });
    }

    const id = uuidv4();
    await run(`
      INSERT INTO project_documents (id, project_id, name, description, file_url, file_size, file_type, category, uploaded_by)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    `, [id, req.params.id, name, description || '', file_url, file_size || 0, file_type || '', category || 'general', req.user.id]);

    const document = await queryOne('SELECT * FROM project_documents WHERE id = $1', [id]);
    res.status(201).json(document);
  } catch (error) {
    res.status(500).json({ error: 'Failed to upload document' });
  }
});

router.delete('/documents/:docId', authenticateToken, async (req, res) => {
  try {
    await run('DELETE FROM project_documents WHERE id = $1', [req.params.docId]);
    res.json({ message: 'Document deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete document' });
  }
});

// ============ Project Risks ============

router.get('/:id/risks', authenticateToken, async (req, res) => {
  try {
    const risks = await query(`
      SELECT r.*, u.real_name as owner_name, c.real_name as creator_name
      FROM project_risks r
      LEFT JOIN users u ON r.owner_id = u.id
      LEFT JOIN users c ON r.created_by = c.id
      WHERE r.project_id = $1
      ORDER BY r.created_at DESC
    `, [req.params.id]);
    res.json(risks);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get risks' });
  }
});

router.post('/:id/risks', authenticateToken, async (req, res) => {
  try {
    const { name, description, category, probability, impact, mitigation_plan, contingency_plan, owner_id } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Risk name cannot be empty' });
    }

    const id = uuidv4();
    await run(`
      INSERT INTO project_risks (id, project_id, name, description, category, probability, impact, mitigation_plan, contingency_plan, owner_id, created_by)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    `, [id, req.params.id, name, description || '', category || 'other', probability || 'medium', impact || 'medium', mitigation_plan || '', contingency_plan || '', owner_id || null, req.user.id]);

    const risk = await queryOne('SELECT * FROM project_risks WHERE id = $1', [id]);
    res.status(201).json(risk);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create risk' });
  }
});

router.put('/risks/:riskId', authenticateToken, async (req, res) => {
  try {
    const { name, description, category, probability, impact, status, mitigation_plan, contingency_plan, owner_id, response_date } = req.body;
    const riskId = req.params.riskId;

    const updates = [];
    const params = [];

    if (name) { updates.push(`name = $${params.length + 1}`); params.push(name); }
    if (description !== undefined) { updates.push(`description = $${params.length + 1}`); params.push(description); }
    if (category) { updates.push(`category = $${params.length + 1}`); params.push(category); }
    if (probability) { updates.push(`probability = $${params.length + 1}`); params.push(probability); }
    if (impact) { updates.push(`impact = $${params.length + 1}`); params.push(impact); }
    if (status) { updates.push(`status = $${params.length + 1}`); params.push(status); }
    if (mitigation_plan !== undefined) { updates.push(`mitigation_plan = $${params.length + 1}`); params.push(mitigation_plan); }
    if (contingency_plan !== undefined) { updates.push(`contingency_plan = $${params.length + 1}`); params.push(contingency_plan); }
    if (owner_id !== undefined) { updates.push(`owner_id = $${params.length + 1}`); params.push(owner_id); }
    if (response_date !== undefined) { updates.push(`response_date = $${params.length + 1}`); params.push(response_date); }

    if (updates.length > 0) {
      updates.push('updated_at = CURRENT_TIMESTAMP');
      params.push(riskId);
      await run(`UPDATE project_risks SET ${updates.join(', ')} WHERE id = $${params.length}`, params);
    }

    const risk = await queryOne('SELECT * FROM project_risks WHERE id = $1', [riskId]);
    res.json(risk);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update risk' });
  }
});

// ============ Project Costs ============

router.get('/:id/costs', authenticateToken, async (req, res) => {
  try {
    const costs = await query(`
      SELECT c.*, u.real_name as creator_name
      FROM project_costs c
      LEFT JOIN users u ON c.created_by = u.id
      WHERE c.project_id = $1
      ORDER BY c.cost_date DESC, c.created_at DESC
    `, [req.params.id]);

    // Stats
    const stats = await queryOne(`
      SELECT 
        SUM(planned_amount) as total_planned,
        SUM(actual_amount) as total_actual
      FROM project_costs WHERE project_id = $1
    `, [req.params.id]);

    res.json({ costs, stats });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get costs' });
  }
});

router.post('/:id/costs', authenticateToken, async (req, res) => {
  try {
    const { category, name, description, planned_amount, actual_amount, cost_date, invoice_no } = req.body;
    if (!category || !name) {
      return res.status(400).json({ error: 'Cost category and name cannot be empty' });
    }

    const id = uuidv4();
    await run(`
      INSERT INTO project_costs (id, project_id, category, name, description, planned_amount, actual_amount, cost_date, invoice_no, created_by)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    `, [id, req.params.id, category, name, description || '', planned_amount || 0, actual_amount || 0, cost_date || null, invoice_no || '', req.user.id]);

    // Update project actual cost
    const totalCostResult = await queryOne('SELECT SUM(actual_amount) as total FROM project_costs WHERE project_id = $1', [req.params.id]);
    const totalCost = totalCostResult?.total || 0;
    await run('UPDATE projects SET actual_cost = $1 WHERE id = $2', [totalCost, req.params.id]);

    const cost = await queryOne('SELECT * FROM project_costs WHERE id = $1', [id]);
    res.status(201).json(cost);
  } catch (error) {
    res.status(500).json({ error: 'Failed to add cost' });
  }
});

// ============ Project Activities ============

router.get('/:id/activities', authenticateToken, async (req, res) => {
  try {
    const { limit = 50 } = req.query;
    const activities = await query(`
      SELECT a.*, u.real_name as user_name, u.avatar
      FROM project_activities a
      LEFT JOIN users u ON a.user_id = u.id
      WHERE a.project_id = $1
      ORDER BY a.created_at DESC
      LIMIT $2
    `, [req.params.id, parseInt(limit)]);
    res.json(activities);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get activities' });
  }
});

// ============ Project Changes ============

// Get project changes
router.get('/:id/changes', authenticateToken, async (req, res) => {
  try {
    const changes = await query(`
      SELECT c.*, 
             u.real_name as applicant_name,
             approver.real_name as approver_name
      FROM project_changes c
      LEFT JOIN users u ON c.applicant_id = u.id
      LEFT JOIN users approver ON c.approver_id = approver.id
      WHERE c.project_id = $1
      ORDER BY c.created_at DESC
    `, [req.params.id]);
    res.json(changes);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get changes' });
  }
});

// Create project change
router.post('/:id/changes', authenticateToken, async (req, res) => {
  try {
    const { type, title, description, reason, impact, original_value, new_value } = req.body;
    if (!title || !type) {
      return res.status(400).json({ error: 'Change title and type cannot be empty' });
    }

    const id = uuidv4();
    await run(`
      INSERT INTO project_changes (
        id, project_id, type, title, description, reason, impact, 
        original_value, new_value, applicant_id, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending')
    `, [id, req.params.id, type, title, description || '', reason || '', impact || '',
      original_value || '', new_value || '', req.user.id]);

    // Log activity
    await run(`
      INSERT INTO project_activities (id, project_id, user_id, action, target_type, target_id, details)
      VALUES ($1, $2, $3, 'create_change', 'change', $4, $5)
    `, [uuidv4(), req.params.id, req.user.id, id, JSON.stringify({ title, type })]);

    const change = await queryOne('SELECT * FROM project_changes WHERE id = $1', [id]);
    res.status(201).json(change);
  } catch (error) {
    console.error('Create change error:', error);
    res.status(500).json({ error: 'Failed to create change' });
  }
});

// Approve change
router.put('/changes/:changeId/approve', authenticateToken, async (req, res) => {
  try {
    const { status, comment } = req.body; // approved | rejected
    const changeId = req.params.changeId;

    const change = await queryOne('SELECT * FROM project_changes WHERE id = $1', [changeId]);
    if (!change) {
      return res.status(404).json({ error: 'Change not found' });
    }

    await run(`
      UPDATE project_changes 
      SET status = $1, approver_id = $2, approve_date = CURRENT_TIMESTAMP, 
          approve_comment = $3, updated_at = CURRENT_TIMESTAMP
      WHERE id = $4
    `, [status, req.user.id, comment || '', changeId]);

    // Log activity
    await run(`
      INSERT INTO project_activities (id, project_id, user_id, action, target_type, target_id, details)
      VALUES ($1, $2, $3, $4, 'change', $5, $6)
    `, [uuidv4(), change.project_id, req.user.id,
    status === 'approved' ? 'approve_change' : 'reject_change',
      changeId, JSON.stringify({ title: change.title, status })]);

    const updated = await queryOne('SELECT * FROM project_changes WHERE id = $1', [changeId]);
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Approval failed' });
  }
});

// ============ Project Comments ============

// Get comments
router.get('/:id/comments', authenticateToken, async (req, res) => {
  try {
    const { target_type, target_id } = req.query;
    let whereClause = 'WHERE c.project_id = $1';
    const params = [req.params.id];

    // Map legacy target_type 'task' to task_id
    if (target_type === 'task' && target_id) {
      whereClause += ` AND c.task_id = $${params.length + 1}`;
      params.push(target_id);
    } else if (target_type === 'project') {
      // Explicitly asking for project comments => task_id is NULL
      whereClause += ` AND c.task_id IS NULL`;
    }

    const comments = await query(`
      SELECT c.*, u.real_name as user_name, u.avatar
      FROM project_comments c
      LEFT JOIN users u ON c.user_id = u.id
      ${whereClause}
      ORDER BY c.created_at DESC
    `, params);
    res.json(comments);
  } catch (error) {
    console.error('Get comments error:', error);
    res.status(500).json({ error: 'Failed to get comments' });
  }
});

// Add comment
router.post('/:id/comments', authenticateToken, async (req, res) => {
  console.log('[DEBUG] Add comment request:', {
    params: req.params,
    body: req.body,
    user: req.user
  });
  try {
    const { content, target_type, target_id, parent_id } = req.body;
    if (!content) {
      return res.status(400).json({ error: 'Comment content cannot be empty' });
    }

    // Map target_type to task_id logic
    // If target_type is 'task', we treat target_id as task_id.
    // Otherwise (project comment), task_id is null.
    let taskId = null;
    if (target_type === 'task' && target_id) {
      taskId = target_id;
    }

    const id = uuidv4();
    console.log('[DEBUG] Inserting comment:', {
      id,
      project_id: req.params.id,
      user_id: req.user.id,
      content,
      task_id: taskId,
      parent_id: parent_id || null
    });

    await run(`
      INSERT INTO project_comments (id, project_id, user_id, content, task_id, parent_id)
      VALUES ($1, $2, $3, $4, $5, $6)
    `, [id, req.params.id, req.user.id, content, taskId, parent_id || null]);

    const comment = await queryOne(`
      SELECT c.*, u.real_name as user_name, u.avatar
      FROM project_comments c
      LEFT JOIN users u ON c.user_id = u.id
      WHERE c.id = $1
    `, [id]);
    res.status(201).json(comment);
  } catch (error) {
    console.error('Add comment error:', error);
    res.status(500).json({ error: 'Failed to add comment', details: error.message });
  }
});

// Delete comment
router.delete('/comments/:commentId', authenticateToken, async (req, res) => {
  try {
    const comment = await queryOne('SELECT user_id FROM project_comments WHERE id = $1', [req.params.commentId]);
    if (!comment) {
      return res.status(404).json({ error: 'Comment not found' });
    }
    if (comment.user_id !== req.user.id && !isAdmin(req.user)) {
      return res.status(403).json({ error: 'You do not have permission to delete comment' });
    }

    await run('DELETE FROM project_comments WHERE id = $1', [req.params.commentId]);
    res.json({ message: 'Comment deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete comment' });
  }
});

// ============ Project Performance ============

// Get project performance stats
router.get('/:id/performance', authenticateToken, async (req, res) => {
  try {
    const projectId = req.params.id;

    // Project progress info
    const project = await queryOne('SELECT * FROM projects WHERE id = $1', [projectId]);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Progress score
    const progressScore = project.progress || 0;

    // Schedule score
    let scheduleScore = 100;
    if (project.end_date) {
      const now = new Date();
      const endDate = new Date(project.end_date);
      const startDate = project.start_date ? new Date(project.start_date) : now;
      const totalDays = Math.max((endDate - startDate) / (1000 * 60 * 60 * 24), 1);
      const elapsedDays = Math.max((now - startDate) / (1000 * 60 * 60 * 24), 0);
      const expectedProgress = Math.min((elapsedDays / totalDays) * 100, 100);
      scheduleScore = progressScore >= expectedProgress ? 100 : Math.max(0, 100 - (expectedProgress - progressScore));
    }

    // Budget score
    let budgetScore = 100;
    if (project.budget > 0) {
      const costRatio = (project.actual_cost || 0) / project.budget * 100;
      const progressRatio = project.progress || 0;
      if (costRatio > progressRatio) {
        budgetScore = Math.max(0, 100 - (costRatio - progressRatio));
      }
    }

    // Task completion stats
    const taskStats = await queryOne(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN status = 'completed' AND actual_end_date <= end_date THEN 1 ELSE 0 END) as on_time,
        SUM(CASE WHEN end_date < CURRENT_DATE AND status != 'completed' THEN 1 ELSE 0 END) as overdue
      FROM project_tasks WHERE project_id = $1
    `, [projectId]);

    // Member contributions
    const memberContributions = await query(`
      SELECT 
        pm.user_id,
        u.real_name,
        COUNT(pt.id) as task_count,
        SUM(CASE WHEN pt.status = 'completed' THEN 1 ELSE 0 END) as completed_count,
        SUM(COALESCE(pt.actual_hours, 0)) as total_hours
      FROM project_members pm
      LEFT JOIN users u ON pm.user_id = u.id
      LEFT JOIN project_tasks pt ON pt.assignee_id = pm.user_id AND pt.project_id = pm.project_id
      WHERE pm.project_id = $1
      GROUP BY pm.user_id, u.real_name
      ORDER BY completed_count DESC
    `, [projectId]);

    // Milestone completion stats
    const milestoneStats = await queryOne(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN status = 'completed' AND actual_date <= due_date THEN 1 ELSE 0 END) as on_time
      FROM project_milestones WHERE project_id = $1
    `, [projectId]);

    // Risk stats
    const riskStats = await queryOne(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) as resolved,
        SUM(CASE WHEN impact = 'high' AND status != 'resolved' THEN 1 ELSE 0 END) as high_risk
      FROM project_risks WHERE project_id = $1
    `, [projectId]);

    // Quality score
    const qualityScore = taskStats.total > 0
      ? Math.round(((taskStats.completed || 0) / taskStats.total) * 100)
      : 0;

    const overallScore = Math.round(
      (progressScore * 0.3) +
      (scheduleScore * 0.25) +
      (budgetScore * 0.25) +
      (qualityScore * 0.2)
    );

    res.json({
      overallScore,
      scores: {
        progress: { score: progressScore, weight: 30, label: 'Progress' },
        schedule: { score: Math.round(scheduleScore), weight: 25, label: 'Schedule' },
        budget: { score: Math.round(budgetScore), weight: 25, label: 'Budget' },
        quality: { score: qualityScore, weight: 20, label: 'Tasks' }
      },
      taskStats: {
        total: taskStats.total || 0,
        completed: taskStats.completed || 0,
        onTime: taskStats.on_time || 0,
        overdue: taskStats.overdue || 0,
        completionRate: taskStats.total > 0 ? Math.round((taskStats.completed / taskStats.total) * 100) : 0
      },
      milestoneStats: {
        total: milestoneStats.total || 0,
        completed: milestoneStats.completed || 0,
        onTime: milestoneStats.on_time || 0
      },
      riskStats: {
        total: riskStats.total || 0,
        resolved: riskStats.resolved || 0,
        highRisk: riskStats.high_risk || 0
      },
      memberContributions,
      budget: {
        planned: project.budget || 0,
        actual: project.actual_cost || 0,
        variance: (project.budget || 0) - (project.actual_cost || 0)
      }
    });
  } catch (error) {
    console.error('Get performance error:', error);
    res.status(500).json({ error: 'Failed to get performance data' });
  }
});

// ============ Project Acceptance ============

// Update project acceptance status
router.post('/:id/acceptance', authenticateToken, async (req, res) => {
  try {
    const { status, acceptance_date, acceptance_comment, deliverables_check } = req.body;
    const projectId = req.params.id;

    const project = await queryOne('SELECT * FROM projects WHERE id = $1', [projectId]);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Update project status to completed and set acceptance date
    await run(`
      UPDATE projects 
      SET status = $1, actual_end_date = $2, updated_at = CURRENT_TIMESTAMP
      WHERE id = $3
    `, [status || 'completed', acceptance_date || new Date().toISOString().split('T')[0], projectId]);

    // Log acceptance activity
    await run(`
      INSERT INTO project_activities (id, project_id, user_id, action, details)
      VALUES ($1, $2, $3, 'acceptance', $4)
    `, [uuidv4(), projectId, req.user.id, JSON.stringify({
      status,
      acceptance_comment: acceptance_comment || '',
      deliverables_check: deliverables_check || []
    })]);

    // If accepted, mark all milestones as completed
    if (status === 'completed') {
      await run(`UPDATE project_milestones SET status = 'completed', actual_date = $1 WHERE project_id = $2 AND status != 'completed'`,
        [acceptance_date || new Date().toISOString().split('T')[0], projectId]);
    }

    const updated = await queryOne('SELECT * FROM projects WHERE id = $1', [projectId]);
    res.json(updated);
  } catch (error) {
    console.error('Acceptance error:', error);
    res.status(500).json({ error: 'Acceptance failed' });
  }
});

// ============ Project Progress ============

// Use shared service
// Phase 6: Real-time Project Financials (Labor + Expenses)
router.get('/:id/financials', authenticateToken, async (req, res) => {
  try {
    const projectId = req.params.id;

    // 1. Labor Cost (Sum of Task Hours * Avg Rate)
    // Note: In a real system, rate comes from user_profiles. For now, assuming fixed rate 500/hr
    const laborStats = await queryOne(`
      SELECT COALESCE(SUM(actual_hours), 0) as total_hours,
             COALESCE(SUM(estimated_hours), 0) as estimated_hours
      FROM project_tasks 
      WHERE project_id = $1
    `, [projectId]);

    const HOURLY_RATE = 500; // Standard cost rate
    const laborCost = (laborStats.total_hours || 0) * HOURLY_RATE;

    // 2. Direct Expenses (from Finance Module)
    // Requires 'project_id' column added in Phase 6 migration
    const expenseStats = await queryOne(`
      SELECT COALESCE(SUM(amount), 0) as total_expenses
      FROM expenses 
      WHERE project_id = $1 AND status = 'approved'
    `, [projectId]);
    const directExpenses = parseFloat(expenseStats?.total_expenses || 0);

    // 3. Budget Info
    const project = await queryOne('SELECT budget_id FROM projects WHERE id = $1', [projectId]);
    let budgetTotal = 0;
    if (project?.budget_id) {
      const budget = await queryOne('SELECT total_amount FROM budgets WHERE id = $1', [project.budget_id]);
      budgetTotal = parseFloat(budget?.total_amount || 0);
    }

    const totalCost = laborCost + directExpenses;

    res.json({
      projectId,
      labor: {
        hours: laborStats.total_hours,
        rate: HOURLY_RATE,
        cost: laborCost
      },
      expenses: {
        direct: directExpenses
      },
      summary: {
        totalCost,
        budget: budgetTotal,
        margin: budgetTotal - totalCost,
        burnRate: budgetTotal > 0 ? ((totalCost / budgetTotal) * 100).toFixed(1) : 0
      }
    });

  } catch (error) {
    console.error('Get project financials error:', error);
    res.status(500).json({ error: 'Failed to calculate financials' });
  }
});

module.exports = router;
