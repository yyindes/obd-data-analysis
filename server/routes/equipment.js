const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../db');
const { authenticateToken, isAdmin } = require('../middleware/auth');

const router = express.Router();

// ============ Statistics (placed first to avoid /:id matching) ============

// Get equipment statistics
router.get('/stats/overview', authenticateToken, async (req, res) => {
  try {
    const total = (await queryOne('SELECT COUNT(*) as count FROM equipments'))?.count || 0;
    const normal = (await queryOne("SELECT COUNT(*) as count FROM equipments WHERE status = 'normal'"))?.count || 0;
    const borrowed = (await queryOne("SELECT COUNT(*) as count FROM equipments WHERE status = 'borrowed'"))?.count || 0;
    const maintenance = (await queryOne("SELECT COUNT(*) as count FROM equipments WHERE status = 'maintenance'"))?.count || 0;
    const scrapped = (await queryOne("SELECT COUNT(*) as count FROM equipments WHERE status = 'scrapped'"))?.count || 0;

    // Statistics by category
    const byCategory = await query(`
      SELECT c.name, COUNT(e.id) as count
      FROM equipment_categories c
      LEFT JOIN equipments e ON c.id = e.category_id
      GROUP BY c.id, c.name
      ORDER BY count DESC
    `);

    // Recent maintenance
    const recentMaintenance = await query(`
      SELECT m.*, e.name as equipment_name, e.code as equipment_code
      FROM equipment_maintenance m
      JOIN equipments e ON m.equipment_id = e.id
      WHERE m.status = 'pending'
      ORDER BY m.created_at DESC
      LIMIT 5
    `);

    // Pending returns
    const pendingReturn = await query(`
      SELECT b.*, e.name as equipment_name, e.code as equipment_code, u.real_name as borrower_name
      FROM equipment_borrow b
      JOIN equipments e ON b.equipment_id = e.id
      JOIN users u ON b.borrower_id = u.id
      WHERE b.status = 'borrowed'
      ORDER BY b.expected_return_date ASC
      LIMIT 5
    `);

    res.json({
      total,
      normal,
      borrowed,
      maintenance,
      scrapped,
      byCategory,
      recentMaintenance,
      pendingReturn
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ error: 'Failed to get statistics' });
  }
});

// ============ Equipment Category Management ============

// Get all equipment categories
router.get('/categories', async (req, res) => {
  try {
    const categories = await query('SELECT * FROM equipment_categories ORDER BY sort_order ASC');
    res.json(categories);
  } catch (error) {
    console.error('Get equipment categories error:', error);
    res.status(500).json({ error: 'Failed to get equipment categories' });
  }
});

// Create equipment category
router.post('/categories', authenticateToken, async (req, res) => {
  try {
    const { name, parent_id, description, icon } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Category name cannot be empty' });
    }
    const id = uuidv4();
    const maxOrder = await queryOne('SELECT MAX(sort_order) as max FROM equipment_categories');
    const sortOrder = (maxOrder?.max || 0) + 1;

    await run('INSERT INTO equipment_categories (id, name, parent_id, description, icon, sort_order) VALUES ($1, $2, $3, $4, $5, $6)',
      [id, name, parent_id || null, description || '', icon || '', sortOrder]);

    const category = await queryOne('SELECT * FROM equipment_categories WHERE id = $1', [id]);
    res.status(201).json(category);
  } catch (error) {
    console.error('Create equipment category error:', error);
    res.status(500).json({ error: 'Failed to create category' });
  }
});

// Update equipment category
router.put('/categories/:id', authenticateToken, async (req, res) => {
  try {
    const { name, parent_id, description, icon, sort_order } = req.body;
    const catId = req.params.id;

    const updates = [];
    const params = [];
    if (name) { updates.push(`name = $${params.length + 1}`); params.push(name); }
    if (parent_id !== undefined) { updates.push(`parent_id = $${params.length + 1}`); params.push(parent_id || null); }
    if (description !== undefined) { updates.push(`description = $${params.length + 1}`); params.push(description); }
    if (icon) { updates.push(`icon = $${params.length + 1}`); params.push(icon); }
    if (sort_order !== undefined) { updates.push(`sort_order = $${params.length + 1}`); params.push(sort_order); }

    if (updates.length > 0) {
      params.push(catId);
      await run(`UPDATE equipment_categories SET ${updates.join(', ')} WHERE id = $${params.length}`, params);
    }

    const category = await queryOne('SELECT * FROM equipment_categories WHERE id = $1', [catId]);
    res.json(category);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update category' });
  }
});

// Delete equipment category
router.delete('/categories/:id', authenticateToken, async (req, res) => {
  try {
    const catId = req.params.id;
    // Check if there are equipments using this category
    const equipCount = await queryOne('SELECT COUNT(*) as count FROM equipments WHERE category_id = $1', [catId]);
    if (equipCount?.count > 0) {
      return res.status(400).json({ error: 'Cannot delete category with equipments' });
    }
    await run('DELETE FROM equipment_categories WHERE id = $1', [catId]);
    res.json({ message: 'Category deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete category' });
  }
});

// ============ Equipment Status Configuration ============

// Get all equipment statuses
router.get('/status', async (req, res) => {
  try {
    const statusList = await query('SELECT * FROM equipment_status ORDER BY sort_order ASC');
    // Convert to frontend required format
    const statusConfig = {};
    statusList.forEach(s => {
      statusConfig[s.key] = {
        id: s.id,
        label: s.label,
        color: `${s.bg_color} ${s.text_color}`,
        dot: s.dot_color,
        is_system: s.is_system === 1
      };
    });
    res.json({ list: statusList, config: statusConfig });
  } catch (error) {
    console.error('Get equipment status error:', error);
    res.status(500).json({ error: 'Failed to get equipment status' });
  }
});

// Create equipment status
router.post('/status', authenticateToken, async (req, res) => {
  try {
    if (!isAdmin(req.user)) {
      return res.status(403).json({ error: 'Only admin can manage equipment status' });
    }
    const { key, label, bg_color, text_color, dot_color } = req.body;
    if (!key || !label) {
      return res.status(400).json({ error: 'Status key and name cannot be empty' });
    }
    // Check if key already exists
    const existing = await queryOne('SELECT id FROM equipment_status WHERE key = $1', [key]);
    if (existing) {
      return res.status(400).json({ error: 'Status key already exists' });
    }
    const id = uuidv4();
    const maxOrder = (await queryOne('SELECT MAX(sort_order) as max FROM equipment_status'))?.max || 0;
    await run(`
      INSERT INTO equipment_status (id, key, label, bg_color, text_color, dot_color, is_system, sort_order)
      VALUES ($1, $2, $3, $4, $5, $6, 0, $7)
    `, [id, key, label, bg_color || 'bg-gray-100', text_color || 'text-gray-700', dot_color || 'bg-gray-500', maxOrder + 1]);
    const status = await queryOne('SELECT * FROM equipment_status WHERE id = $1', [id]);
    res.status(201).json(status);
  } catch (error) {
    console.error('Create status error:', error);
    res.status(500).json({ error: 'Failed to create status' });
  }
});

// Update equipment status
router.put('/status/:id', authenticateToken, async (req, res) => {
  try {
    if (!isAdmin(req.user)) {
      return res.status(403).json({ error: 'Only admin can manage equipment status' });
    }
    const { label, bg_color, text_color, dot_color, sort_order } = req.body;
    const status = await queryOne('SELECT * FROM equipment_status WHERE id = $1', [req.params.id]);
    if (!status) {
      return res.status(404).json({ error: 'Status not found' });
    }
    await run(`
      UPDATE equipment_status SET 
        label = COALESCE($1, label),
        bg_color = COALESCE($2, bg_color),
        text_color = COALESCE($3, text_color),
        dot_color = COALESCE($4, dot_color),
        sort_order = COALESCE($5, sort_order)
      WHERE id = $6
    `, [label, bg_color, text_color, dot_color, sort_order, req.params.id]);
    const updated = await queryOne('SELECT * FROM equipment_status WHERE id = $1', [req.params.id]);
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update status' });
  }
});

// Delete equipment status
router.delete('/status/:id', authenticateToken, async (req, res) => {
  try {
    if (!isAdmin(req.user)) {
      return res.status(403).json({ error: 'Only admin can manage equipment status' });
    }
    const status = await queryOne('SELECT * FROM equipment_status WHERE id = $1', [req.params.id]);
    if (!status) {
      return res.status(404).json({ error: 'Status not found' });
    }
    if (status.is_system === 1) {
      return res.status(400).json({ error: 'Cannot delete system preset status' });
    }
    // Check if there are equipments using this status
    const used = await queryOne('SELECT COUNT(*) as count FROM equipments WHERE status = $1', [status.key]);
    if (used?.count > 0) {
      return res.status(400).json({ error: 'Cannot delete status with equipments' });
    }
    await run('DELETE FROM equipment_status WHERE id = $1', [req.params.id]);
    res.json({ message: 'Status deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete status' });
  }
});

// ============ Public API (no login required, for QR code scanning) ============

// Get public equipment info by code (no login required)
router.get('/public/:code', async (req, res) => {
  try {
    const equipment = await queryOne(`
      SELECT e.id, e.name, e.code, e.model, e.brand, e.specifications,
             e.purchase_date, e.warranty_date, e.location, e.status, e.images,
             e.description, c.name as category_name, u.real_name as custodian_name,
             e.created_at
      FROM equipments e
      LEFT JOIN equipment_categories c ON e.category_id = c.id
      LEFT JOIN users u ON e.custodian_id = u.id
      WHERE e.code = $1
    `, [req.params.code]);

    if (!equipment) {
      return res.status(404).json({ error: 'Equipment not found' });
    }

    // Get status config
    const statusInfo = await queryOne('SELECT * FROM equipment_status WHERE key = $1', [equipment.status]);

    res.json({
      ...equipment,
      status_label: statusInfo?.label || equipment.status,
      status_color: statusInfo ? `${statusInfo.bg_color} ${statusInfo.text_color}` : 'bg-gray-100 text-gray-700'
    });
  } catch (error) {
    console.error('Get public equipment error:', error);
    res.status(500).json({ error: 'Failed to get equipment info' });
  }
});

// ============ Equipment Management ============

// Get equipment list
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { category_id, status, search, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    // DATA SCOPING
    const { getAccessibleScope, SCOPE_ALL, SCOPE_DEPARTMENT } = require('../services/permissionService');
    const scope = await getAccessibleScope(req.user.id, 'equipment');

    let whereClause = 'WHERE 1=1';
    const params = [];

    // Apply Scope to Custodian
    if (scope.type !== SCOPE_ALL) {
      if (scope.type === SCOPE_DEPARTMENT && scope.ids && scope.ids.length > 0) {
        const placeholders = scope.ids.map((_, i) => `$${i + 1}`).join(',');
        // Custodian is in my Dept OR I am Custodian
        whereClause += ` AND (u.department_id IN (${placeholders}) OR e.custodian_id = $${scope.ids.length + 1})`;
        params.push(...scope.ids, req.user.id);
      } else {
        // Self: Only see equipments I am custodian of
        whereClause += ` AND e.custodian_id = $${params.length + 1}`;
        params.push(req.user.id);
      }
    }

    if (category_id) {
      whereClause += ` AND e.category_id = $${params.length + 1}`;
      params.push(category_id);
    }
    if (status) {
      whereClause += ` AND e.status = $${params.length + 1}`;
      params.push(status);
    }
    if (search) {
      const pIdx = params.length + 1;
      whereClause += ` AND (e.name LIKE $${pIdx} OR e.code LIKE $${pIdx} OR e.model LIKE $${pIdx})`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm);
    }

    const countSql = `
      SELECT COUNT(*) as total 
      FROM equipments e 
      LEFT JOIN users u ON e.custodian_id = u.id
      ${whereClause}
    `;
    const countResult = await queryOne(countSql, params);
    const total = countResult?.total || 0;

    const sql = `
      SELECT e.*, c.name as category_name, u.real_name as custodian_name
      FROM equipments e
      LEFT JOIN equipment_categories c ON e.category_id = c.id
      LEFT JOIN users u ON e.custodian_id = u.id
      ${whereClause}
      ORDER BY e.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const equipments = await query(sql, [...params, parseInt(limit), offset]);

    res.json({
      data: equipments,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Get equipments error:', error);
    res.status(500).json({ error: 'Failed to get equipment list' });
  }
});

// Get single equipment details
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const equipment = await queryOne(`
      SELECT e.*, c.name as category_name, u.real_name as custodian_name,
             creator.real_name as creator_name
      FROM equipments e
      LEFT JOIN equipment_categories c ON e.category_id = c.id
      LEFT JOIN users u ON e.custodian_id = u.id
      LEFT JOIN users creator ON e.created_by = creator.id
      WHERE e.id = $1
    `, [req.params.id]);

    if (!equipment) {
      return res.status(404).json({ error: 'Equipment not found' });
    }

    // Security Check
    const { canManageResource } = require('../services/permissionService');
    // Check if user manages the custodian's department
    const canManageCustodian = await canManageResource(req.user.id, equipment.department_id, equipment.custodian_id); // Note: equipment usually has department_id directly or via custodian

    // Fallback: Equipment might not have department_id directly in join, check logic
    // The query joins users u (custodian). u.department_id is what matters usually.
    // Re-checking query: e.department_id exists in CREATE but not selected in GET explicitly? 
    // SELECT e.* includes department_id.

    const isCustodian = equipment.custodian_id === req.user.id;
    const isCreator = equipment.created_by === req.user.id;
    const isAdmin = ['admin', 'super_admin'].includes(req.user.role);

    if (!isAdmin && !isCustodian && !isCreator && !canManageCustodian) {
      // Also allow if user has 'equipment:view_all' (if such perm exists, but for now stick to scope)
      // Or checking if user is in the same department?
      // Usually Equipment is public in company, but user asked for security.
      // Compromise: If user can view the list (Scope), they can view detail.

      // Let's use getAccessibleScope logic to be consistent with List
      const { getAccessibleScope, SCOPE_ALL, SCOPE_DEPARTMENT } = require('../services/permissionService');
      const scope = await getAccessibleScope(req.user.id, 'equipment');

      let inScope = false;
      if (scope.type === SCOPE_ALL) inScope = true;
      else if (scope.type === SCOPE_DEPARTMENT) {
        if (scope.ids && equipment.department_id && scope.ids.includes(equipment.department_id)) inScope = true;
        // Also check custodian dept if equip dept is null
        // But simplest is:
        if (equipment.custodian_id === req.user.id) inScope = true;
      } else {
        if (equipment.custodian_id === req.user.id) inScope = true;
      }

      if (!inScope) {
        return res.status(403).json({ error: 'Unauthorized: You do not have permission to view this equipment' });
      }
    }

    res.json(equipment);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get equipment details' });
  }
});

// Create equipment
router.post('/', authenticateToken, async (req, res) => {
  try {
    const {
      name, code, category_id, model, brand, specifications,
      purchase_date, purchase_price, warranty_date, supplier,
      location, custodian_id, description, images
    } = req.body;

    if (!name || !code) {
      return res.status(400).json({ error: 'Equipment name and code cannot be empty' });
    }

    // Check if code already exists
    const existing = await queryOne('SELECT id FROM equipments WHERE code = $1', [code]);
    if (existing) {
      return res.status(400).json({ error: 'Equipment code already exists' });
    }

    const id = uuidv4();
    const qrcode = `EQ-${code}-${Date.now()}`; // Simple QR code content

    await run(`
      INSERT INTO equipments (id, name, code, category_id, model, brand, specifications,
        purchase_date, purchase_price, warranty_date, supplier, location, custodian_id,
        status, qrcode, images, description, created_by)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'normal', $14, $15, $16, $17)
    `, [id, name, code, category_id || null, model || '', brand || '', specifications || '',
      purchase_date || null, purchase_price || null, warranty_date || null, supplier || '',
      location || '', custodian_id || null, qrcode, images || '', description || '', req.user.id]);

    const equipment = await queryOne('SELECT * FROM equipments WHERE id = $1', [id]);
    res.status(201).json(equipment);
  } catch (error) {
    console.error('Create equipment error:', error);
    res.status(500).json({ error: 'Failed to create equipment' });
  }
});

// Update equipment
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const equipId = req.params.id;
    const {
      name, code, category_id, model, brand, specifications,
      purchase_date, purchase_price, warranty_date, supplier,
      location, custodian_id, status, description, images
    } = req.body;

    const existing = await queryOne('SELECT id, custodian_id FROM equipments WHERE id = $1', [equipId]);
    if (!existing) {
      return res.status(404).json({ error: 'Equipment not found' });
    }

    // Permission Check
    const { canManageResource, checkPermission } = require('../services/permissionService');
    const custodian = await queryOne('SELECT department_id FROM users WHERE id = $1', [existing.custodian_id || 0]);
    const canManage = await canManageResource(req.user.id, custodian?.department_id, existing.custodian_id);

    if (!canManage) {
      const hasOverride = await checkPermission(req.user.id, 'equipment:edit_any');
      if (!hasOverride) {
        return res.status(403).json({ error: 'No permission to update this equipment' });
      }
    }

    // Check if code already exists
    if (code) {
      const codeExists = await queryOne('SELECT id FROM equipments WHERE code = $1 AND id != $2', [code, equipId]);
      if (codeExists) {
        return res.status(400).json({ error: 'Equipment code already exists' });
      }
    }

    const updates = [];
    const params = [];

    if (name) { updates.push(`name = $${params.length + 1}`); params.push(name); }
    if (code) { updates.push(`code = $${params.length + 1}`); params.push(code); }
    if (category_id !== undefined) { updates.push(`category_id = $${params.length + 1}`); params.push(category_id || null); }
    if (model !== undefined) { updates.push(`model = $${params.length + 1}`); params.push(model); }
    if (brand !== undefined) { updates.push(`brand = $${params.length + 1}`); params.push(brand); }
    if (specifications !== undefined) { updates.push(`specifications = $${params.length + 1}`); params.push(specifications); }
    if (purchase_date !== undefined) { updates.push(`purchase_date = $${params.length + 1}`); params.push(purchase_date); }
    if (purchase_price !== undefined) { updates.push(`purchase_price = $${params.length + 1}`); params.push(purchase_price); }
    if (warranty_date !== undefined) { updates.push(`warranty_date = $${params.length + 1}`); params.push(warranty_date); }
    if (supplier !== undefined) { updates.push(`supplier = $${params.length + 1}`); params.push(supplier); }
    if (location !== undefined) { updates.push(`location = $${params.length + 1}`); params.push(location); }
    if (custodian_id !== undefined) { updates.push(`custodian_id = $${params.length + 1}`); params.push(custodian_id || null); }
    if (status) { updates.push(`status = $${params.length + 1}`); params.push(status); }
    if (description !== undefined) { updates.push(`description = $${params.length + 1}`); params.push(description); }
    if (images !== undefined) { updates.push(`images = $${params.length + 1}`); params.push(images); }

    if (updates.length > 0) {
      updates.push('updated_at = CURRENT_TIMESTAMP');
      params.push(equipId);
      await run(`UPDATE equipments SET ${updates.join(', ')} WHERE id = $${params.length}`, params);
    }

    const equipment = await queryOne(`
      SELECT e.*, c.name as category_name, u.real_name as custodian_name
      FROM equipments e
      LEFT JOIN equipment_categories c ON e.category_id = c.id
      LEFT JOIN users u ON e.custodian_id = u.id
      WHERE e.id = $1
    `, [equipId]);
    res.json(equipment);
  } catch (error) {
    console.error('Update equipment error:', error);
    res.status(500).json({ error: 'Failed to update equipment' });
  }
});

// Delete equipment
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const equipId = req.params.id;
    const existing = await queryOne('SELECT id, custodian_id FROM equipments WHERE id = $1', [equipId]);
    if (!existing) {
      return res.status(404).json({ error: 'Equipment not found' });
    }

    // Permission Check
    const { canManageResource, checkPermission } = require('../services/permissionService');
    const custodian = await queryOne('SELECT department_id FROM users WHERE id = $1', [existing.custodian_id || 0]);
    const canManage = await canManageResource(req.user.id, custodian?.department_id, existing.custodian_id);

    if (!canManage) {
      const hasOverride = await checkPermission(req.user.id, 'equipment:delete_any');
      if (!hasOverride) {
        return res.status(403).json({ error: 'No permission to delete this equipment' });
      }
    }

    await run('DELETE FROM equipments WHERE id = $1', [equipId]);
    res.json({ message: 'Equipment deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete equipment' });
  }
});

// ============ Maintenance Management ============

// Get maintenance records
router.get('/:id/maintenance', authenticateToken, async (req, res) => {
  try {
    const records = await query(`
      SELECT m.*, u.real_name as handler_name, c.real_name as creator_name
      FROM equipment_maintenance m
      LEFT JOIN users u ON m.handler_id = u.id
      LEFT JOIN users c ON m.created_by = c.id
      WHERE m.equipment_id = $1
      ORDER BY m.created_at DESC
    `, [req.params.id]);
    res.json(records);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get maintenance records' });
  }
});

// Create maintenance record
router.post('/:id/maintenance', authenticateToken, async (req, res) => {
  try {
    const { type, description, cost, start_date, end_date, handler_id, result, attachments } = req.body;
    const equipmentId = req.params.id;

    if (!type) {
      return res.status(400).json({ error: 'Maintenance type cannot be empty' });
    }

    const id = uuidv4();
    await run(`
      INSERT INTO equipment_maintenance (id, equipment_id, type, description, cost, start_date, end_date, status, handler_id, result, attachments, created_by)
      VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', $8, $9, $10, $11)
    `, [id, equipmentId, type, description || '', cost || null, start_date || null, end_date || null, handler_id || null, result || '', attachments || '', req.user.id]);

    const record = await queryOne('SELECT * FROM equipment_maintenance WHERE id = $1', [id]);
    res.status(201).json(record);
  } catch (error) {
    console.error('Create maintenance error:', error);
    res.status(500).json({ error: 'Failed to create maintenance record' });
  }
});

// Update maintenance record status
router.put('/maintenance/:id', authenticateToken, async (req, res) => {
  try {
    const { status, result, end_date, cost } = req.body;
    const maintId = req.params.id;

    const updates = [];
    const params = [];
    if (status) { updates.push(`status = $${params.length + 1}`); params.push(status); }
    if (result !== undefined) { updates.push(`result = $${params.length + 1}`); params.push(result); }
    if (end_date) { updates.push(`end_date = $${params.length + 1}`); params.push(end_date); }
    if (cost !== undefined) { updates.push(`cost = $${params.length + 1}`); params.push(cost); }
    updates.push('updated_at = CURRENT_TIMESTAMP');
    params.push(maintId);

    await run(`UPDATE equipment_maintenance SET ${updates.join(', ')} WHERE id = $${params.length}`, params);

    const record = await queryOne('SELECT * FROM equipment_maintenance WHERE id = $1', [maintId]);
    res.json(record);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update maintenance record' });
  }
});

// ============ Borrow Management ============

// Get borrow records
router.get('/:id/borrow', authenticateToken, async (req, res) => {
  try {
    const records = await query(`
      SELECT b.*, u.real_name as borrower_name, a.real_name as approver_name
      FROM equipment_borrow b
      LEFT JOIN users u ON b.borrower_id = u.id
      LEFT JOIN users a ON b.approver_id = a.id
      WHERE b.equipment_id = $1
      ORDER BY b.created_at DESC
    `, [req.params.id]);
    res.json(records);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get borrow records' });
  }
});

// Create borrow request
router.post('/:id/borrow', authenticateToken, async (req, res) => {
  try {
    const { expected_return_date, purpose } = req.body;
    const equipmentId = req.params.id;

    // Check if equipment can be borrowed
    const equipment = await queryOne('SELECT status FROM equipments WHERE id = $1', [equipmentId]);
    if (!equipment) {
      return res.status(404).json({ error: 'Equipment not found' });
    }
    if (equipment.status === 'borrowed') {
      return res.status(400).json({ error: 'Equipment already borrowed' });
    }
    if (equipment.status !== 'normal') {
      return res.status(400).json({ error: 'Equipment current status cannot be borrowed' });
    }

    const id = uuidv4();
    await run(`
      INSERT INTO equipment_borrow (id, equipment_id, borrower_id, borrow_date, expected_return_date, purpose, status)
      VALUES ($1, $2, $3, CURRENT_TIMESTAMP, $4, $5, 'borrowed')
    `, [id, equipmentId, req.user.id, expected_return_date || null, purpose || '']);

    // Update equipment status to borrowed
    await run('UPDATE equipments SET status = $1 WHERE id = $2', ['borrowed', equipmentId]);

    const record = await queryOne('SELECT * FROM equipment_borrow WHERE id = $1', [id]);
    res.status(201).json(record);
  } catch (error) {
    console.error('Create borrow error:', error);
    res.status(500).json({ error: 'Failed to create borrow request' });
  }
});

// Return equipment
router.post('/borrow/:id/return', authenticateToken, async (req, res) => {
  try {
    const { return_condition, remarks } = req.body;
    const borrowId = req.params.id;

    const borrowRecord = await queryOne('SELECT * FROM equipment_borrow WHERE id = $1', [borrowId]);
    if (!borrowRecord) {
      return res.status(404).json({ error: 'Borrow record not found' });
    }

    await run(`
      UPDATE equipment_borrow SET 
        actual_return_date = CURRENT_TIMESTAMP,
        status = 'returned',
        return_condition = $1,
        remarks = $2,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $3
    `, [return_condition || 'Normal', remarks || '', borrowId]);

    // Update equipment status
    await run('UPDATE equipments SET status = $1 WHERE id = $2', ['normal', borrowRecord.equipment_id]);

    const record = await queryOne('SELECT * FROM equipment_borrow WHERE id = $1', [borrowId]);
    res.json(record);
  } catch (error) {
    res.status(500).json({ error: 'Failed to return equipment' });
  }
});

// ============ Scrap Management ============

// Get scrap records
router.get('/:id/scrap', authenticateToken, async (req, res) => {
  try {
    const records = await query(`
      SELECT s.*, u.real_name as creator_name, a.real_name as approver_name
      FROM equipment_scrap s
      LEFT JOIN users u ON s.created_by = u.id
      LEFT JOIN users a ON s.approver_id = a.id
      WHERE s.equipment_id = $1
      ORDER BY s.created_at DESC
    `, [req.params.id]);
    res.json(records);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get scrap records' });
  }
});

// Apply for scrap
router.post('/:id/scrap', authenticateToken, async (req, res) => {
  try {
    const { reason, residual_value, disposal_method, attachments } = req.body;
    const equipmentId = req.params.id;

    if (!reason) {
      return res.status(400).json({ error: 'Scrap reason cannot be empty' });
    }

    const id = uuidv4();
    await run(`
      INSERT INTO equipment_scrap (id, equipment_id, reason, residual_value, disposal_method, status, attachments, created_by)
      VALUES ($1, $2, $3, $4, $5, 'pending', $6, $7)
    `, [id, equipmentId, reason, residual_value || 0, disposal_method || '', attachments || '', req.user.id]);

    // Update equipment status
    await run('UPDATE equipments SET status = $1 WHERE id = $2', ['scrapping', equipmentId]);

    const record = await queryOne('SELECT * FROM equipment_scrap WHERE id = $1', [id]);
    res.status(201).json(record);
  } catch (error) {
    console.error('Create scrap error:', error);
    res.status(500).json({ error: 'Failed to create scrap request' });
  }
});

// Approve scrap
router.post('/scrap/:id/approve', authenticateToken, async (req, res) => {
  try {
    const { approved } = req.body;
    const scrapId = req.params.id;

    const scrapRecord = await queryOne('SELECT * FROM equipment_scrap WHERE id = $1', [scrapId]);
    if (!scrapRecord) {
      return res.status(404).json({ error: 'Scrap record not found' });
    }

    const newStatus = approved ? 'approved' : 'rejected';
    await run(`
      UPDATE equipment_scrap SET 
        status = $1,
        approver_id = $2,
        scrap_date = CASE WHEN $3 = 'approved' THEN CURRENT_DATE ELSE scrap_date END
      WHERE id = $4
    `, [newStatus, req.user.id, newStatus, scrapId]);

    // Update equipment status
    if (approved) {
      await run('UPDATE equipments SET status = $1 WHERE id = $2', ['scrapped', scrapRecord.equipment_id]);
    } else {
      await run('UPDATE equipments SET status = $1 WHERE id = $2', ['normal', scrapRecord.equipment_id]);
    }

    const record = await queryOne('SELECT * FROM equipment_scrap WHERE id = $1', [scrapId]);
    res.json(record);
  } catch (error) {
    res.status(500).json({ error: 'Approval failed' });
  }
});

module.exports = router;
