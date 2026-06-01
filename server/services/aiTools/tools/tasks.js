/**
 * 任务管理工具
 * 包含任务的 CRUD 和状态管理功能
 */

const { query, queryOne, run } = require('../../../db');
const { v4: uuidv4 } = require('uuid');

const taskTools = {
    // 查询任务
    get_my_tasks: {
        description: '获取我的任务列表',
        parameters: ['status'],
        execute: async (params, userId) => {
            try {
                let sql = `
          SELECT t.id, t.title, t.description, t.priority, t.status, t.due_date, t.created_at
          FROM tasks t
          WHERE (t.assignee_id = $1 OR t.creator_id = $1)`;
                const queryParams = [userId];

                if (params.status && params.status !== 'all') {
                    sql += ` AND t.status = $2`;
                    queryParams.push(params.status);
                }
                sql += ` ORDER BY t.due_date ASC NULLS LAST LIMIT 10`;

                const tasks = await query(sql, queryParams);
                return {
                    success: true,
                    data: tasks,
                    message: `找到 ${tasks.length} 个任务`
                };
            } catch (error) {
                console.error('get_my_tasks error:', error);
                return { success: false, message: '获取任务时出错: ' + error.message };
            }
        }
    },

    // 创建任务
    create_task: {
        description: '创建新任务',
        parameters: ['title', 'description', 'priority', 'due_date', 'estimated_hours'],

        execute: async (params, userId) => {
            try {
                const id = uuidv4();

                if (!params.title) {
                    return { success: false, message: '请提供任务标题' };
                }

                await run(`
          INSERT INTO tasks (id, title, description, priority, status, due_date, creator_id, assignee_id, created_at, estimated_hours)
          VALUES ($1, $2, $3, $4, 'pending', $5, $6, $6, NOW(), $7)
        `, [
                    id, params.title, params.description || '',
                    params.priority || 'medium', params.due_date || null,
                    userId, params.estimated_hours || 0
                ]);


                return {
                    success: true,
                    data: { id, title: params.title },
                    message: `任务「${params.title}」已创建成功`
                };
            } catch (error) {
                console.error('create_task error:', error);
                return { success: false, message: '创建任务时出错: ' + error.message };
            }
        }
    },

    // 更新任务状态
    update_task_status: {
        description: '更新任务状态（pending/in_progress/completed/cancelled）',
        parameters: ['task_id', 'status'],
        execute: async (params, userId) => {
            try {
                const validStatus = ['pending', 'in_progress', 'completed', 'cancelled'];

                if (!params.task_id || !params.status) {
                    return { success: false, message: '请提供任务ID和新状态' };
                }
                if (!validStatus.includes(params.status)) {
                    return { success: false, message: `状态必须是: ${validStatus.join(', ')}` };
                }

                const task = await queryOne(`SELECT id FROM tasks WHERE id = $1 AND assignee_id = $2`, [params.task_id, userId]);
                if (!task) {
                    return { success: false, message: '任务不存在或无权修改' };
                }

                await run(`
          UPDATE tasks SET status = $1, updated_at = NOW()
          WHERE id = $2 AND assignee_id = $3
        `, [params.status, params.task_id, userId]);

                return {
                    success: true,
                    message: `任务状态已更新为 ${params.status}`
                };
            } catch (error) {
                console.error('update_task_status error:', error);
                return { success: false, message: '更新任务状态时出错: ' + error.message };
            }
        }
    },

    // 提交任务成果
    submit_task_result: {
        description: '提交任务成果，等待验收',
        parameters: ['task_id', 'result'],
        execute: async (params, userId) => {
            try {
                if (!params.task_id || !params.result) {
                    return { success: false, message: '请提供任务ID和成果描述' };
                }

                const task = await queryOne(`SELECT id, title FROM tasks WHERE id = $1 AND assignee_id = $2`, [params.task_id, userId]);
                if (!task) {
                    return { success: false, message: '任务不存在或无权操作' };
                }

                await run(`UPDATE tasks SET result = $1, status = 'submitted', progress = 100, updated_at = NOW() WHERE id = $2`,
                    [params.result, params.task_id]);

                // 记录日志
                await run(`INSERT INTO task_logs (id, task_id, user_id, action, new_value) VALUES ($1, $2, $3, 'submitted', $4)`,
                    [uuidv4(), params.task_id, userId, params.result.substring(0, 200)]);

                return {
                    success: true,
                    message: `任务「${task.title}」成果已提交，等待验收`
                };
            } catch (error) {
                console.error('submit_task_result error:', error);
                return { success: false, message: '提交成果时出错: ' + error.message };
            }
        }
    },

    // 添加任务评论
    add_task_comment: {
        description: '给任务添加评论',
        parameters: ['task_id', 'content'],
        execute: async (params, userId) => {
            try {
                if (!params.task_id || !params.content) {
                    return { success: false, message: '请提供任务ID和评论内容' };
                }

                const task = await queryOne(`SELECT id, title FROM tasks WHERE id = $1 AND (assignee_id = $2 OR creator_id = $2)`, [params.task_id, userId]);
                if (!task) {
                    return { success: false, message: '任务不存在或无权评论' };
                }

                await run(`INSERT INTO task_comments (id, task_id, user_id, content) VALUES ($1, $2, $3, $4)`,
                    [uuidv4(), params.task_id, userId, params.content]);

                return {
                    success: true,
                    message: `已在任务「${task.title}」添加评论`
                };
            } catch (error) {
                console.error('add_task_comment error:', error);
                return { success: false, message: '添加评论时出错: ' + error.message };
            }
        }
    },

    // 更新任务进度
    update_task_progress: {
        description: '更新任务完成进度（0-100）',
        parameters: ['task_id', 'progress'],
        execute: async (params, userId) => {
            try {
                if (!params.task_id || params.progress === undefined) {
                    return { success: false, message: '请提供任务ID和进度值' };
                }

                const progress = Math.min(100, Math.max(0, parseInt(params.progress) || 0));
                const task = await queryOne(`SELECT id, title, progress as old_progress FROM tasks WHERE id = $1 AND assignee_id = $2`, [params.task_id, userId]);
                if (!task) {
                    return { success: false, message: '任务不存在或无权修改' };
                }

                await run(`UPDATE tasks SET progress = $1, updated_at = NOW() WHERE id = $2`, [progress, params.task_id]);

                // 记录日志
                await run(`INSERT INTO task_logs (id, task_id, user_id, action, old_value, new_value) VALUES ($1, $2, $3, 'progress_updated', $4, $5)`,
                    [uuidv4(), params.task_id, userId, `${task.old_progress}%`, `${progress}%`]);

                return {
                    success: true,
                    message: `任务「${task.title}」进度已更新为 ${progress}%`
                };
            } catch (error) {
                console.error('update_task_progress error:', error);
                return { success: false, message: '更新进度时出错: ' + error.message };
            }
        }
    },

    // 获取协作简报 (Phase 3)
    get_collaboration_briefing: {
        description: '获取过去 24 小时的协作简报（任务进度、里程碑完成、冲突警报等）。用于生成每日早报或复盘。',
        parameters: [],
        execute: async (params, userId) => {
            try {
                const { query } = require('../../../db');
                const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

                // 1. 获取任务动态
                const updates = await query(`
                    SELECT t.title, tl.action, tl.new_value, u.real_name
                    FROM task_logs tl
                    JOIN tasks t ON tl.task_id = t.id
                    JOIN users u ON tl.user_id = u.id
                    WHERE tl.created_at >= $1 AND (t.assignee_id = $2 OR t.creator_id = $2)
                    ORDER BY tl.created_at DESC LIMIT 10
                `, [last24h, userId]);

                // 2. 获取里程碑完成情况
                const milestones = await query(`
                    SELECT pm.name, p.name as project_name
                    FROM project_milestones pm
                    JOIN projects p ON pm.project_id = p.id
                    JOIN project_members mem ON p.id = mem.project_id
                    WHERE pm.status = 'completed' AND pm.actual_date >= $1 AND mem.user_id = $2
                `, [last24h, userId]);

                if (updates.length === 0 && milestones.length === 0) {
                    return { success: true, message: '过去 24 小时内没有任何显著的协作活动。' };
                }

                return {
                    success: true,
                    data: { updates, milestones },
                    message: '已获取协作简报数据。'
                };
            } catch (error) {
                return { success: false, message: '获取协作简报失败: ' + error.message };
            }
        }
    }
};


module.exports = taskTools;
