const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// ============ Department Management ============

// Get organization tree
router.get('/tree', async (req, res) => {
  try {
    const departments = await query('SELECT * FROM departments ORDER BY sort_order ASC');
    const users = await query(`
      SELECT u.id, u.real_name, u.username, u.position, u.department_id, u.avatar, u.status, u.role
      FROM users u
      WHERE u.status = 'active'
    `);

    // Build tree structure
    const buildTree = (parentId = null) => {
      return departments
        .filter(d => d.parent_id === parentId)
        .map(dept => ({
          ...dept,
          children: buildTree(dept.id),
          members: users.filter(u => u.department_id === dept.id)
        }));
    };

    res.json(buildTree());
  } catch (error) {
    console.error('Get org tree error:', error);
    res.status(500).json({ error: 'Failed to get organization tree' });
  }
});

// Get all departments
router.get('/departments', async (req, res) => {
  try {
    const departments = await query('SELECT * FROM departments ORDER BY sort_order ASC');
    res.json(departments);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get departments' });
  }
});

// Create department
router.post('/departments', authenticateToken, async (req, res) => {
  try {
    const { name, parent_id, description, manager_id } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Department name cannot be empty' });
    }

    const deptId = uuidv4();
    const maxOrder = await queryOne('SELECT MAX(sort_order) as max FROM departments');
    const sortOrder = (maxOrder?.max || 0) + 1;

    await run(
      'INSERT INTO departments (id, name, parent_id, description, manager_id, sort_order) VALUES ($1, $2, $3, $4, $5, $6)',
      [deptId, name, parent_id || null, description || '', manager_id || null, sortOrder]
    );

    const dept = await queryOne('SELECT * FROM departments WHERE id = $1', [deptId]);
    res.status(201).json(dept);
  } catch (error) {
    console.error('Create department error:', error);
    res.status(500).json({ error: 'Failed to create department' });
  }
});

// Update department
router.put('/departments/:id', authenticateToken, async (req, res) => {
  try {
    const { name, parent_id, description, manager_id, sort_order } = req.body;
    const deptId = req.params.id;

    const existing = await queryOne('SELECT id FROM departments WHERE id = $1', [deptId]);
    if (!existing) {
      return res.status(404).json({ error: 'Department not found' });
    }

    const updates = [];
    const params = [];

    if (name) { updates.push(`name = $${params.length + 1}`); params.push(name); }
    if (parent_id !== undefined) { updates.push(`parent_id = $${params.length + 1}`); params.push(parent_id || null); }
    if (description !== undefined) { updates.push(`description = $${params.length + 1}`); params.push(description); }
    if (manager_id !== undefined) { updates.push(`manager_id = $${params.length + 1}`); params.push(manager_id || null); }
    if (sort_order !== undefined) { updates.push(`sort_order = $${params.length + 1}`); params.push(sort_order); }

    if (updates.length > 0) {
      params.push(deptId);
      await run(`UPDATE departments SET ${updates.join(', ')} WHERE id = $${params.length}`, params);
    }

    const dept = await queryOne('SELECT * FROM departments WHERE id = $1', [deptId]);
    res.json(dept);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update department' });
  }
});

// Delete department
router.delete('/departments/:id', authenticateToken, async (req, res) => {
  try {
    const deptId = req.params.id;

    // Check if has sub-departments
    const childCount = await queryOne('SELECT COUNT(*) as count FROM departments WHERE parent_id = $1', [deptId]);
    if (childCount?.count > 0) {
      return res.status(400).json({ error: 'Please delete sub-departments first' });
    }

    // Check if has employees
    const userCount = await queryOne('SELECT COUNT(*) as count FROM users WHERE department_id = $1', [deptId]);
    if (userCount?.count > 0) {
      return res.status(400).json({ error: 'Department has employees, cannot delete' });
    }

    await run('DELETE FROM departments WHERE id = $1', [deptId]);
    res.json({ message: 'Department deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete department' });
  }
});

// ============ Role Management ============

// Get all roles
router.get('/roles', async (req, res) => {
  try {
    const roles = await query('SELECT * FROM roles ORDER BY created_at ASC');
    res.json(roles);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get roles' });
  }
});

// Create role
router.post('/roles', authenticateToken, async (req, res) => {
  try {
    const { name, description, permissions } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Role name cannot be empty' });
    }

    const roleId = uuidv4();
    await run(
      'INSERT INTO roles (id, name, description, permissions) VALUES ($1, $2, $3, $4)',
      [roleId, name, description || '', permissions || '']
    );

    const role = await queryOne('SELECT * FROM roles WHERE id = $1', [roleId]);
    res.status(201).json(role);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create role' });
  }
});

// ============ Employee Management ============

// Get employee list
router.get('/employees', authenticateToken, async (req, res) => {
  try {
    const { department_id, search, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let whereClause = "WHERE 1=1";
    const params = [];

    if (department_id) {
      whereClause += ` AND u.department_id = $${params.length + 1}`;
      params.push(department_id);
    }

    if (search) {
      whereClause += ` AND (u.real_name LIKE $${params.length + 1} OR u.username LIKE $${params.length + 2} OR u.email LIKE $${params.length + 3})`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }

    const countSql = `SELECT COUNT(*) as total FROM users u ${whereClause}`;
    const countResult = await queryOne(countSql, params);
    const total = countResult?.total || 0;

    const sql = `
      SELECT u.id, u.username, u.email, u.real_name, u.phone, u.avatar, 
             u.department_id, u.position, u.status, u.created_at, u.role, u.permissions,
             d.name as department_name
      FROM users u
      LEFT JOIN departments d ON u.department_id = d.id
      ${whereClause}
      ORDER BY u.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const employees = await query(sql, [...params, parseInt(limit), offset]);

    res.json({
      employees,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Get employees error:', error);
    res.status(500).json({ error: 'Failed to get employees' });
  }
});

// Update employee info
router.put('/employees/:id', authenticateToken, async (req, res) => {
  try {
    const userId = req.params.id;
    const { real_name, phone, department_id, position, status, permissions, role, supervisor_id } = req.body;

    console.log('Update employee:', { userId, real_name, phone, department_id, position, status, permissions, role, supervisor_id });

    const existing = await queryOne('SELECT id FROM users WHERE id = $1', [userId]);
    if (!existing) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    const updates = [];
    const params = [];

    if (real_name !== undefined) { updates.push(`real_name = $${params.length + 1}`); params.push(real_name); }
    if (phone !== undefined) { updates.push(`phone = $${params.length + 1}`); params.push(phone); }
    if (department_id !== undefined) { updates.push(`department_id = $${params.length + 1}`); params.push(department_id || null); }
    if (position !== undefined) { updates.push(`position = $${params.length + 1}`); params.push(position); }
    if (status !== undefined) { updates.push(`status = $${params.length + 1}`); params.push(status); }
    if (permissions !== undefined) { updates.push(`permissions = $${params.length + 1}`); params.push(permissions); }
    if (role !== undefined) { updates.push(`role = $${params.length + 1}`); params.push(role); }
    if (supervisor_id !== undefined) { updates.push(`supervisor_id = $${params.length + 1}`); params.push(supervisor_id || null); }

    console.log('Update SQL:', updates, params);

    if (updates.length > 0) {
      updates.push('updated_at = CURRENT_TIMESTAMP');
      params.push(userId);
      await run(`UPDATE users SET ${updates.join(', ')} WHERE id = $${params.length}`, params);
    }

    const user = await queryOne(`
      SELECT u.*, d.name as department_name, s.real_name as supervisor_name
      FROM users u
      LEFT JOIN departments d ON u.department_id = d.id
      LEFT JOIN users s ON u.supervisor_id = s.id
      WHERE u.id = $1
    `, [userId]);

    console.log('Updated user:', user);

    res.json(user);
  } catch (error) {
    console.error('Update employee error:', error);
    res.status(500).json({ error: 'Failed to update employee' });
  }
});

// 获取所有用户列表（用于选择器）
router.get('/users', authenticateToken, async (req, res) => {
  try {
    const users = await query(`
      SELECT u.id, u.real_name, u.username, u.avatar, u.position, u.department_id, d.name as department_name
      FROM users u
      LEFT JOIN departments d ON u.department_id = d.id
      WHERE u.status = 'active'
      ORDER BY u.real_name
    `);
    res.json({ data: users });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get users' });
  }
});

module.exports = router;
