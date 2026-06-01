/**
 * 日程管理工具
 * 包含日程的 CRUD 和冲突检测功能
 */

const { query, queryOne, run, isPostgres } = require('../../../db');
const { v4: uuidv4 } = require('uuid');

// SQL 兼容辅助函数
const dateColumn = (col) => isPostgres ? `${col}::date` : `date(${col})`;
const currentDate = () => isPostgres ? 'CURRENT_DATE' : "date('now')";

const scheduleTools = {
    // 查询今日日程
    get_today_schedules: {
        description: '获取今天的日程安排',
        parameters: [],
        execute: async (params, userId) => {
            try {
                const schedules = await query(`
          SELECT id, title, description, start_time, end_time, location, type
          FROM schedules
          WHERE creator_id = $1 AND ${dateColumn('start_time')} = ${currentDate()}
          ORDER BY start_time ASC
        `, [userId]);

                return {
                    success: true,
                    data: schedules,
                    message: schedules.length > 0 ? `今天有 ${schedules.length} 个日程` : '今天没有日程安排'
                };
            } catch (error) {
                console.error('get_today_schedules error:', error);
                return { success: false, message: '获取日程时出错: ' + error.message };
            }
        }
    },

    // 创建日程
    create_schedule: {
        description: '创建新的日程安排',
        parameters: ['title', 'start_time', 'end_time', 'description', 'location', 'type', 'task_id'],

        execute: async (params, userId) => {
            try {
                const id = uuidv4();

                if (!params.title || !params.start_time) {
                    return { success: false, message: '请提供日程标题和开始时间' };
                }

                await run(`
          INSERT INTO schedules (id, creator_id, title, description, start_time, end_time, location, type, created_at, task_id)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), $9)
        `, [
                    id, userId, params.title, params.description || '',
                    params.start_time, params.end_time || params.start_time,
                    params.location || '', params.type || 'meeting', params.task_id || null
                ]);


                return {
                    success: true,
                    data: { id, title: params.title, start_time: params.start_time },
                    message: `日程「${params.title}」已创建成功`
                };
            } catch (error) {
                console.error('create_schedule error:', error);
                return { success: false, message: '创建日程时出错: ' + error.message };
            }
        }
    },

    // 日程冲突检测
    check_schedule_conflict: {
        description: '检查指定时间段是否与现有日程冲突',
        parameters: ['start_time', 'end_time', 'exclude_id'],
        execute: async (params, userId) => {
            try {
                if (!params.start_time || !params.end_time) {
                    return { success: false, message: '请提供开始时间和结束时间' };
                }

                let sql = `
          SELECT id, title, start_time, end_time, location, type
          FROM schedules
          WHERE creator_id = $1
            AND start_time < $3
            AND end_time > $2`;
                const queryParams = [userId, params.start_time, params.end_time];

                if (params.exclude_id) {
                    sql += ` AND id != $4`;
                    queryParams.push(params.exclude_id);
                }
                sql += ` ORDER BY start_time ASC`;

                const conflicts = await query(sql, queryParams);

                if (conflicts.length === 0) {
                    return {
                        success: true,
                        data: { hasConflict: false, conflicts: [] },
                        message: '无日程冲突'
                    };
                }

                return {
                    success: true,
                    data: {
                        hasConflict: true,
                        conflicts: conflicts.map(c => ({
                            id: c.id,
                            title: c.title,
                            start_time: c.start_time,
                            end_time: c.end_time,
                            location: c.location,
                            type: c.type
                        }))
                    },
                    message: `发现 ${conflicts.length} 个日程冲突`
                };
            } catch (error) {
                console.error('check_schedule_conflict error:', error);
                return { success: false, message: '检查日程冲突时出错: ' + error.message };
            }
        }
    },

    // 自动为任务同步日程 (Sync Task to Schedule)
    sync_task_to_schedule: {
        description: '自动为任务预留日程时间',
        parameters: ['task_id', 'start_time', 'duration_hours'],
        execute: async (params, userId) => {
            try {
                if (!params.task_id || !params.start_time) {
                    return { success: false, message: '请提供任务ID和预留开始时间' };
                }

                const task = await queryOne('SELECT id, title, estimated_hours FROM tasks WHERE id = $1', [params.task_id]);
                if (!task) return { success: false, message: '未找到指定任务' };

                const hours = parseFloat(params.duration_hours) || parseFloat(task.estimated_hours) || 1;
                const startTime = new Date(params.start_time);
                const endTime = new Date(startTime.getTime() + (hours * 60 * 60 * 1000));

                const scheduleId = uuidv4();
                await run(`
                    INSERT INTO schedules (id, creator_id, title, description, start_time, end_time, type, task_id, created_at)
                    VALUES ($1, $2, $3, $4, $5, $6, 'focus', $7, NOW())
                `, [
                    scheduleId,
                    userId,
                    `[专注] ${task.title}`,
                    `自动同步自任务: ${task.title}`,
                    startTime.toISOString(),
                    endTime.toISOString(),
                    task.id
                ]);

                return {
                    success: true,
                    data: { scheduleId, title: task.title, hours },
                    message: `已为任务「${task.title}」成功预留 ${hours} 小时专注时间`
                };
            } catch (error) {
                console.error('sync_task_to_schedule error:', error);
                return { success: false, message: '同步任务到日程失败: ' + error.message };
            }
        }
    }
};


module.exports = scheduleTools;
