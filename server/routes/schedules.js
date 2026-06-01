const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, run } = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Unified Calendar Endpoint (Schedules + Tasks + Project Milestones)
router.get('/unified', authenticateToken, async (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    const userId = req.user.id;
    const events = [];

    // 1. Schedules (My schedules or participated)
    const scheduleRows = await query(`
      SELECT s.id, s.title, s.start_time, s.end_time, 'schedule' as type, s.type as subtype
      FROM schedules s
      LEFT JOIN schedule_participants sp ON s.id = sp.schedule_id
      WHERE (s.creator_id = $1 OR sp.user_id = $1)
      AND s.start_time >= $2 AND s.start_time <= $3
    `, [userId, start_date || '1970-01-01', end_date || '2099-12-31']);

    events.push(...scheduleRows.map(r => ({
      id: r.id,
      title: r.title,
      start: r.start_time,
      end: r.end_time,
      type: 'schedule',
      color: '#10B981' // emerald-500
    })));

    // 2. Personal Tasks (Assigned to me)
    const taskRows = await query(`
      SELECT id, title, due_date, status
      FROM tasks 
      WHERE assignee_id = $1 
      AND due_date IS NOT NULL
      AND due_date >= $2 AND due_date <= $3
      AND status != 'cancelled'
    `, [userId, start_date || '1970-01-01', end_date || '2099-12-31']);

    events.push(...taskRows.map(r => ({
      id: r.id,
      title: `[任务] ${r.title}`,
      start: r.due_date, // Full day or specific time? Usually date.
      end: r.due_date,
      type: 'task',
      status: r.status,
      color: '#8B5CF6', // violet-500
      allDay: true
    })));

    // 3. Project Tasks (Assigned to me)
    const projTaskRows = await query(`
      SELECT pt.id, pt.name as title, pt.end_date, pt.status, p.name as project_name
      FROM project_tasks pt
      JOIN projects p ON pt.project_id = p.id
      WHERE pt.assignee_id = $1
      AND pt.end_date IS NOT NULL
      AND pt.end_date >= $2 AND pt.end_date <= $3
      AND pt.status != 'cancelled'
    `, [userId, start_date || '1970-01-01', end_date || '2099-12-31']);

    events.push(...projTaskRows.map(r => ({
      id: r.id,
      title: `[项目] ${r.title}`,
      start: r.end_date,
      end: r.end_date,
      type: 'project_task',
      status: r.status,
      color: '#3B82F6', // blue-500
      allDay: true
    })));

    // 4. Project Milestones (Projects I am a member of)
    const milestoneRows = await query(`
      SELECT pm.id, pm.name as title, pm.due_date, p.name as project_name
      FROM project_milestones pm
      JOIN projects p ON pm.project_id = p.id
      JOIN project_members mem ON p.id = mem.project_id
      WHERE mem.user_id = $1
      AND pm.due_date IS NOT NULL
      AND pm.due_date >= $2 AND pm.due_date <= $3
    `, [userId, start_date || '1970-01-01', end_date || '2099-12-31']);

    events.push(...milestoneRows.map(r => ({
      id: r.id,
      title: `[里程碑] ${r.title}`,
      start: r.due_date,
      end: r.due_date,
      type: 'milestone',
      color: '#F59E0B', // amber-500
      allDay: true
    })));

    // 5. Announcements (Company Events)
    const announcementRows = await query(`
      SELECT id, title, publish_at, type
      FROM announcements
      WHERE status = 'published'
      AND publish_at IS NOT NULL
      AND publish_at >= $1 AND publish_at <= $2
    `, [start_date || '1970-01-01', end_date || '2099-12-31']);

    events.push(...announcementRows.map(r => ({
      id: r.id,
      title: `[公告] ${r.title}`,
      start: r.publish_at,
      end: r.publish_at,
      type: 'announcement',
      color: '#EC4899', // pink-500
      allDay: true
    })));

    res.json(events);
  } catch (error) {
    console.error('Unified calendar error:', error);
    res.status(500).json({ error: 'Failed to fetch calendar events' });
  }
});

// Get schedule list
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { start_date, end_date, year, month, type } = req.query;

    const { getAccessibleScope, SCOPE_ALL, SCOPE_DEPARTMENT, SCOPE_SELF } = require('../services/permissionService');
    const scope = await getAccessibleScope(req.user.id, 'schedule');

    // Default: View Self
    let whereClause = `WHERE 1=1`;
    let params = [];

    if (scope.type === SCOPE_ALL) {
      whereClause += '';
    } else if (scope.type === SCOPE_DEPARTMENT) {
      if (scope.ids && scope.ids.length > 0) {
        const placeholders = scope.ids.map((_, i) => `$${params.length + i + 3}`).join(',');
        whereClause += ` AND (
          s.creator_id = $1 OR sp.user_id = $2 
          OR u.department_id IN (${placeholders})
        )`;
        params.push(req.user.id, req.user.id, ...scope.ids);
      } else {
        whereClause += ` AND (s.creator_id = $1 OR sp.user_id = $2)`;
        params.push(req.user.id, req.user.id);
      }
    } else {
      whereClause += ` AND (s.creator_id = $1 OR sp.user_id = $2)`;
      params.push(req.user.id, req.user.id);
    }

    // Support query by year and month
    if (year && month) {
      const monthStart = `${year}-${String(month).padStart(2, '0')}-01`;
      const nextMonth = parseInt(month) === 12 ? 1 : parseInt(month) + 1;
      const nextYear = parseInt(month) === 12 ? parseInt(year) + 1 : parseInt(year);
      const monthEnd = `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`;
      whereClause += ` AND s.start_time >= $${params.length + 1} AND s.start_time < $${params.length + 2}`;
      params.push(monthStart, monthEnd);
    } else {
      if (start_date) {
        whereClause += ` AND s.end_time >= $${params.length + 1}`;
        params.push(start_date);
      }
      if (end_date) {
        whereClause += ` AND s.start_time <= $${params.length + 1}`;
        params.push(end_date);
      }
    }

    if (type) {
      whereClause += ` AND s.type = $${params.length + 1}`;
      params.push(type);
    }

    const schedules = await query(`
      SELECT DISTINCT s.*, 
             COALESCE(u.real_name, u.username) as creator_name,
             s.start_time::date as start_date,
             s.start_time::time as start_time_only,
             s.end_time::date as end_date,
             s.end_time::time as end_time_only
      FROM schedules s
      LEFT JOIN schedule_participants sp ON s.id = sp.schedule_id
      LEFT JOIN users u ON s.creator_id = u.id
      ${whereClause}
      ORDER BY s.start_time ASC
    `, params);

    // Get participants for each schedule
    const result = [];
    for (const schedule of schedules) {
      const participants = await query(`
        SELECT u.id, u.real_name, u.avatar, sp.status
        FROM schedule_participants sp
        JOIN users u ON sp.user_id = u.id
        WHERE sp.schedule_id = $1
      `, [schedule.id]);
      result.push({ ...schedule, participants });
    }

    res.json(result);
  } catch (error) {
    console.error('Get schedules error:', error);
    res.status(500).json({ error: 'Failed to get schedule list' });
  }
});

// Get today schedules
router.get('/today', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const today = new Date().toISOString().split('T')[0];

    const schedules = await query(`
      SELECT DISTINCT s.*, 
             COALESCE(u.real_name, u.username) as creator_name,
             s.start_time::time as start_time,
             s.end_time::time as end_time
      FROM schedules s
      LEFT JOIN schedule_participants sp ON s.id = sp.schedule_id
      LEFT JOIN users u ON s.creator_id = u.id
      WHERE (s.creator_id = $1 OR sp.user_id = $2)
      AND s.start_time::date = $3
      ORDER BY s.start_time ASC
    `, [userId, userId, today]);

    res.json(schedules);
  } catch (error) {
    console.error('Get today schedules error:', error);
    res.status(500).json({ error: 'Failed to get today schedules' });
  }
});

// Create schedule
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { title, description, location, start_time, end_time, start_date, start_time: startTimeOnly, end_date, all_day, type, reminder, participants, task_id } = req.body;

    // Support two time formats: complete datetime or separate date/time
    let finalStartTime = start_time;
    let finalEndTime = end_time;

    if (start_date && !start_time) {
      // If passed separate date and time
      const timeValue = startTimeOnly || '09:00';
      finalStartTime = `${start_date} ${timeValue}`;
      finalEndTime = `${end_date || start_date} ${req.body.end_time || '18:00'}`;
    }

    if (!title || !finalStartTime) {
      return res.status(400).json({ error: 'Please fill in required information' });
    }

    // If no end time, default to add one hour
    if (!finalEndTime) {
      const startDate = new Date(finalStartTime);
      startDate.setHours(startDate.getHours() + 1);
      finalEndTime = startDate.toISOString().slice(0, 19).replace('T', ' ');
    }

    const scheduleId = uuidv4();
    await run(`
      INSERT INTO schedules (id, title, description, location, start_time, end_time, all_day, type, creator_id, reminder, task_id)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    `, [scheduleId, title, description || '', location || '', finalStartTime, finalEndTime, all_day ? 1 : 0, type || 'meeting', req.user.id, reminder || 15, task_id || null]);

    // Add participants
    if (participants && participants.length > 0) {
      for (const userId of participants) {
        const pId = uuidv4();
        await run('INSERT INTO schedule_participants (id, schedule_id, user_id) VALUES ($1, $2, $3)', [pId, scheduleId, userId]);
      }
    }

    const schedule = await queryOne(`
      SELECT s.*, COALESCE(u.real_name, u.username) as creator_name
      FROM schedules s
      JOIN users u ON s.creator_id = u.id
      WHERE s.id = $1
    `, [scheduleId]);

    res.status(201).json(schedule);
  } catch (error) {
    console.error('Create schedule error:', error);
    res.status(500).json({ error: 'Failed to create schedule' });
  }
});

// Get single schedule
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const schedule = await queryOne(`
      SELECT s.*, u.real_name as creator_name
      FROM schedules s
      JOIN users u ON s.creator_id = u.id
      WHERE s.id = $1
    `, [req.params.id]);

    if (!schedule) {
      return res.status(404).json({ error: 'Schedule not found' });
    }

    const participants = await query(`
      SELECT u.id, u.real_name, u.avatar, sp.status
      FROM schedule_participants sp
      JOIN users u ON sp.user_id = u.id
      WHERE sp.schedule_id = $1
    `, [req.params.id]);

    schedule.participants = participants;

    // Security Check: Only Creator or Participants can view
    const isCreator = schedule.creator_id === req.user.id;
    const isParticipant = participants.some(p => p.id === req.user.id);
    const isAdmin = ['admin', 'super_admin'].includes(req.user.role);

    if (!isCreator && !isParticipant && !isAdmin) {
      return res.status(403).json({ error: 'Unauthorized: You do not have permission to view this schedule' });
    }

    res.json(schedule);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get schedule details' });
  }
});

// Update schedule
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const scheduleId = req.params.id;
    const { title, description, location, start_time, end_time, all_day, type, reminder, participants, task_id } = req.body;

    const existing = await queryOne('SELECT creator_id FROM schedules WHERE id = $1', [scheduleId]);
    if (!existing) {
      return res.status(404).json({ error: 'Schedule not found' });
    }

    if (existing.creator_id !== req.user.id) {
      return res.status(403).json({ error: 'No permission to modify this schedule' });
    }

    const updates = [];
    const params = [];

    if (title) { updates.push(`title = $${params.length + 1}`); params.push(title); }
    if (description !== undefined) { updates.push(`description = $${params.length + 1}`); params.push(description); }
    if (location !== undefined) { updates.push(`location = $${params.length + 1}`); params.push(location); }
    if (start_time) { updates.push(`start_time = $${params.length + 1}`); params.push(start_time); }
    if (end_time) { updates.push(`end_time = $${params.length + 1}`); params.push(end_time); }
    if (all_day !== undefined) { updates.push(`all_day = $${params.length + 1}`); params.push(all_day ? 1 : 0); }
    if (type) { updates.push(`type = $${params.length + 1}`); params.push(type); }
    if (reminder !== undefined) { updates.push(`reminder = $${params.length + 1}`); params.push(reminder); }
    if (task_id !== undefined) { updates.push(`task_id = $${params.length + 1}`); params.push(task_id || null); }

    if (updates.length > 0) {
      params.push(scheduleId);
      await run(`UPDATE schedules SET ${updates.join(', ')} WHERE id = $${params.length}`, params);
    }

    // Update participants
    if (participants) {
      await run('DELETE FROM schedule_participants WHERE schedule_id = $1', [scheduleId]);
      for (const userId of participants) {
        const pId = uuidv4();
        await run('INSERT INTO schedule_participants (id, schedule_id, user_id) VALUES ($1, $2, $3)', [pId, scheduleId, userId]);
      }
    }

    const schedule = await queryOne(`
      SELECT s.*, u.real_name as creator_name
      FROM schedules s
      JOIN users u ON s.creator_id = u.id
      WHERE s.id = $1
    `, [scheduleId]);

    res.json(schedule);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update schedule' });
  }
});

// Delete schedule
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const schedule = await queryOne('SELECT creator_id FROM schedules WHERE id = $1', [req.params.id]);
    if (!schedule) {
      return res.status(404).json({ error: 'Schedule not found' });
    }

    await run('DELETE FROM schedule_participants WHERE schedule_id = $1', [req.params.id]);
    await run('DELETE FROM schedules WHERE id = $1', [req.params.id]);

    res.json({ message: 'Schedule deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete schedule' });
  }
});

// Respond to schedule invitation
router.post('/:id/respond', authenticateToken, async (req, res) => {
  try {
    const { status } = req.body;

    if (!['accepted', 'declined', 'tentative'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    await run(
      'UPDATE schedule_participants SET status = $1 WHERE schedule_id = $2 AND user_id = $3',
      [status, req.params.id, req.user.id]
    );

    res.json({ message: 'Responded' });
  } catch (error) {
    res.status(500).json({ error: 'Operation failed' });
  }
});

module.exports = router;
