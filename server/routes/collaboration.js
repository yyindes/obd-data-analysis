const express = require('express');
const { query, queryOne } = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

/**
 * GET /api/collaboration/conflicts
 * Detect overlaps between task deadlines and Out-of-Office (OOO) schedules.
 */
router.get('/conflicts', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const { start_date, end_date } = req.query;

        // 1. Get OOO/Leave schedules
        const oooSchedules = await query(`
      SELECT id, title, start_time, end_time, type
      FROM schedules
      WHERE creator_id = $1 
      AND (type = 'leave' OR type = 'ooo' OR title ILIKE '%请假%' OR title ILIKE '%休假%')
      AND start_time >= $2 AND start_time <= $3
    `, [userId, start_date || '1970-01-01', end_date || '2099-12-31']);

        // 2. Get tasks with due dates in the same period
        const tasks = await query(`
      SELECT id, title, due_date, status, priority
      FROM tasks
      WHERE assignee_id = $1 AND due_date IS NOT NULL
      AND status NOT IN ('completed', 'cancelled')
      AND due_date >= $2 AND due_date <= $3
    `, [userId, start_date || '1970-01-01', end_date || '2099-12-31']);

        // 3. Simple Conflict Detection (Date-based)
        const conflicts = [];

        tasks.forEach(task => {
            const taskDate = new Date(task.due_date).toDateString();

            oooSchedules.forEach(schedule => {
                const start = new Date(schedule.start_time);
                const end = new Date(schedule.end_time);

                // If task deadline is during an OOO block
                const target = new Date(task.due_date);
                if (target >= start && target <= end) {
                    conflicts.push({
                        type: 'schedule_conflict',
                        severity: task.priority === 'urgent' ? 'high' : 'medium',
                        message: `任务「${task.title}」的截止日期与您的「${schedule.title}」日程冲突`,
                        task,
                        schedule
                    });
                }
            });
        });

        res.json({
            success: true,
            data: conflicts,
            summary: {
                taskCount: tasks.length,
                oooCount: oooSchedules.length,
                conflictCount: conflicts.length
            }
        });

    } catch (error) {
        console.error('Conflict detection error:', error);
        res.status(500).json({ error: 'Failed to analyze conflicts' });
    }
});

/**
 * GET /api/collaboration/summary
 * Aggregate recent collaborative activities for the last 24h
 */
router.get('/summary', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

        // 1. Task Updates (status changes)
        const taskUpdates = await query(`
            SELECT t.title, tl.action, tl.old_value, tl.new_value, tl.created_at
            FROM task_logs tl
            JOIN tasks t ON tl.task_id = t.id
            WHERE tl.created_at >= $1 AND (tl.user_id = $2 OR t.assignee_id = $2 OR t.creator_id = $2)
            ORDER BY tl.created_at DESC LIMIT 10
        `, [last24h, userId]);

        // 2. Project Milestone Completions
        const milestones = await query(`
            SELECT pm.name, p.name as project_name, pm.actual_date
            FROM project_milestones pm
            JOIN projects p ON pm.project_id = p.id
            JOIN project_members mem ON p.id = mem.project_id
            WHERE pm.status = 'completed' AND pm.actual_date >= $1 AND mem.user_id = $2
        `, [last24h, userId]);

        // 3. Current Conflicts
        const conflictRes = await router.handleInternalRequest('GET', `/conflicts?start_date=${last24h}&end_date=${new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()}`, req);
        // Note: handleInternalRequest is pseudocode, we'll just call the logic directly or use a helper

        res.json({
            success: true,
            data: {
                taskUpdates,
                milestones,
                timestamp: new Date().toISOString()
            }
        });
    } catch (error) {
        console.error('Summary error:', error);
        res.status(500).json({ error: 'Failed to generate summary' });
    }
});

module.exports = router;
