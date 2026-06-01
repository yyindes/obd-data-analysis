const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../db');
const { authenticateToken } = require('../middleware/auth');

// ==================== 会议室管理 ====================

// 获取会议室列表
router.get('/rooms', authenticateToken, async (req, res) => {
  try {
    const rooms = await query(`SELECT * FROM meeting_rooms ORDER BY name`);
    res.json({ success: true, data: rooms });
  } catch (error) {
    console.error('Get meeting rooms error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== 会议管理 ====================

// 获取会议列表
router.get('/meetings', authenticateToken, async (req, res) => {
  try {
    const { date, room_id, status, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = '1=1';
    const params = [];

    if (date) {
      whereClause += ` AND DATE(m.start_time) = $${params.length + 1}`;
      params.push(date);
    }
    if (room_id) {
      whereClause += ` AND m.room_id = $${params.length + 1}`;
      params.push(room_id);
    }
    if (status) {
      whereClause += ` AND m.status = $${params.length + 1}`;
      params.push(status);
    }

    const sql = `
      SELECT m.*, u.real_name as organizer_name, r.name as room_name
      FROM meetings m
      LEFT JOIN users u ON m.organizer_id = u.id
      LEFT JOIN meeting_rooms r ON m.room_id = r.id
      WHERE ${whereClause}
      ORDER BY m.start_time DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const meetings = await query(sql, [...params, parseInt(limit), offset]);

    res.json({ success: true, data: meetings });
  } catch (error) {
    console.error('Get meetings error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 创建会议
router.post('/meetings', authenticateToken, async (req, res) => {
  try {
    const { title, room_id, start_time, end_time, description, participants } = req.body;

    const id = uuidv4();
    const sql = `
      INSERT INTO meetings (id, title, room_id, organizer_id, start_time, end_time, description, participants, status, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'scheduled', NOW())
    `;

    await run(sql, [id, title, room_id, req.user.id, start_time, end_time, description, JSON.stringify(participants || [])]);

    res.json({ success: true, message: '会议创建成功', data: { id } });
  } catch (error) {
    console.error('Create meeting error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== 车辆管理 ====================

// 获取车辆列表
router.get('/vehicles', authenticateToken, async (req, res) => {
  try {
    const { status } = req.query;

    let whereClause = '1=1';
    const params = [];

    if (status) {
      whereClause += ` AND status = $${params.length + 1}`;
      params.push(status);
    }

    const sql = `SELECT * FROM vehicles WHERE ${whereClause} ORDER BY plate_number`;
    const vehicles = await query(sql, params);

    res.json({ success: true, data: vehicles });
  } catch (error) {
    console.error('Get vehicles error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 用车申请
router.post('/vehicles/apply', authenticateToken, async (req, res) => {
  try {
    const { vehicle_id, purpose, start_time, end_time, destination } = req.body;

    const id = uuidv4();
    const sql = `
      INSERT INTO vehicle_applications (id, vehicle_id, applicant_id, purpose, start_time, end_time, destination, status, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', NOW())
    `;

    await run(sql, [id, vehicle_id, req.user.id, purpose, start_time, end_time, destination]);

    res.json({ success: true, message: '用车申请已提交', data: { id } });
  } catch (error) {
    console.error('Apply vehicle error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== 办公用品 ====================

// 获取用品列表
router.get('/supplies', authenticateToken, async (req, res) => {
  try {
    const { category, low_stock } = req.query;

    let whereClause = '1=1';
    const params = [];

    if (category) {
      whereClause += ` AND category = $${params.length + 1}`;
      params.push(category);
    }
    if (low_stock === 'true') {
      whereClause += ' AND stock_quantity <= min_quantity';
    }

    const sql = `SELECT * FROM office_supplies WHERE ${whereClause} ORDER BY category, name`;
    const supplies = await query(sql, params);

    res.json({ success: true, data: supplies });
  } catch (error) {
    console.error('Get supplies error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// 领用申请
router.post('/supplies/apply', authenticateToken, async (req, res) => {
  try {
    const { items } = req.body;

    const id = uuidv4();
    const sql = `
      INSERT INTO supply_applications (id, applicant_id, items, status, created_at)
      VALUES ($1, $2, $3, 'pending', NOW())
    `;

    await run(sql, [id, req.user.id, JSON.stringify(items)]);

    res.json({ success: true, message: '领用申请已提交', data: { id } });
  } catch (error) {
    console.error('Apply supplies error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== AI分析 ====================

router.get('/ai/analysis', authenticateToken, async (req, res) => {
  try {
    const meetingStats = await queryOne(`
        SELECT COUNT(*) as total, 
               SUM(CASE WHEN start_time >= NOW() THEN 1 ELSE 0 END) as upcoming
        FROM meetings WHERE start_time >= NOW() - INTERVAL '30 days'
      `);

    const vehicleStats = await queryOne(`
        SELECT COUNT(*) as total,
               SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END) as available
        FROM vehicles
      `);

    const supplyStats = await queryOne(`
        SELECT COUNT(*) as total,
               SUM(CASE WHEN stock_quantity <= min_quantity THEN 1 ELSE 0 END) as low_stock
        FROM office_supplies
      `);

    res.json({
      success: true,
      data: {
        summary: {
          meeting_count: meetingStats?.total || 0,
          upcoming_meetings: meetingStats?.upcoming || 0,
          vehicle_count: vehicleStats?.total || 0,
          available_vehicles: vehicleStats?.available || 0,
          supply_count: supplyStats?.total || 0,
          low_stock_count: supplyStats?.low_stock || 0
        },
        insights: [
          { type: 'info', title: '会议安排', content: `近30天共安排${meetingStats?.total || 0}场会议，${meetingStats?.upcoming || 0}场待召开` },
          { type: vehicleStats?.available < 2 ? 'warning' : 'success', title: '车辆状态', content: `${vehicleStats?.available || 0}/${vehicleStats?.total || 0}辆车可用` },
          { type: (supplyStats?.low_stock || 0) > 0 ? 'warning' : 'success', title: '库存预警', content: (supplyStats?.low_stock || 0) > 0 ? `${supplyStats?.low_stock}种物品库存不足` : '库存充足' }
        ]
      }
    });
  } catch (error) {
    console.error('Admin AI analysis error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
