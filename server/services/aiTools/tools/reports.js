/**
 * 报告生成与分析工具
 * 包含周报生成、智能分析、趋势对比等功能
 */

const { query, queryOne } = require('../../../db');
const { cleanSummary, extractKeyMetrics, extractReportStructure } = require('../utils/metricsExtractor');
const { generateMarkdownReport, generateHtmlReport } = require('../utils/reportGenerator');
const { dateColumn, currentDate } = require('../utils/sqlCompat');

const reportTools = {
    // 生成周报
    generate_weekly_report: {
        description: '基于本周任务、日程、项目进度自动生成周报',
        parameters: ['week_offset'],
        execute: async (params, userId) => {
            try {
                const weekOffset = params.week_offset || 0;
                const now = new Date();
                const weekStart = new Date(now);
                weekStart.setDate(now.getDate() - now.getDay() - (weekOffset * 7) + 1);
                const weekEnd = new Date(weekStart);
                weekEnd.setDate(weekStart.getDate() + 6);

                // 获取本周任务
                const tasks = await query(`
          SELECT title, status, priority, completed_at
          FROM tasks
          WHERE assignee_id = $1 AND (
            (status = 'completed' AND completed_at >= $2) OR
            (status IN ('pending', 'in_progress'))
          )
          ORDER BY status, priority DESC
        `, [userId, weekStart.toISOString()]);

                // 获取本周日程
                const schedules = await query(`
          SELECT title, type, start_time, location
          FROM schedules
          WHERE creator_id = $1 AND start_time >= $2 AND start_time <= $3
          ORDER BY start_time ASC
        `, [userId, weekStart.toISOString(), weekEnd.toISOString()]);

                // 获取用户信息
                const user = await queryOne('SELECT real_name, position, department_id FROM users WHERE id = $1', [userId]);
                const dept = user?.department_id ? await queryOne('SELECT name FROM departments WHERE id = $1', [user.department_id]) : null;

                const completedTasks = tasks.filter(t => t.status === 'completed');
                const pendingTasks = tasks.filter(t => t.status !== 'completed');

                const report = {
                    period: `${weekStart.toLocaleDateString('zh-CN')} - ${weekEnd.toLocaleDateString('zh-CN')}`,
                    author: user?.real_name || '用户',
                    department: dept?.name || '未知',
                    position: user?.position || '',
                    summary: {
                        completed_tasks: completedTasks.length,
                        pending_tasks: pendingTasks.length,
                        meetings: schedules.filter(s => s.type === 'meeting').length,
                        total_schedules: schedules.length
                    },
                    completed: completedTasks.map(t => t.title),
                    pending: pendingTasks.map(t => t.title),
                    schedules: schedules.map(s => `${new Date(s.start_time).toLocaleDateString('zh-CN')} ${s.title}`)
                };

                // 生成 Markdown 周报
                let markdown = `# 工作周报\n\n`;
                markdown += `**报告人**: ${report.author} | **部门**: ${report.department} | **周期**: ${report.period}\n\n`;
                markdown += `## 一、本周完成\n\n`;
                if (report.completed.length > 0) {
                    report.completed.forEach(t => markdown += `- ✅ ${t}\n`);
                } else {
                    markdown += `- 暂无完成任务\n`;
                }
                markdown += `\n## 二、进行中/待办\n\n`;
                if (report.pending.length > 0) {
                    report.pending.forEach(t => markdown += `- 🔄 ${t}\n`);
                } else {
                    markdown += `- 暂无待办任务\n`;
                }
                markdown += `\n## 三、会议/日程\n\n`;
                if (report.schedules.length > 0) {
                    report.schedules.forEach(s => markdown += `- 📅 ${s}\n`);
                } else {
                    markdown += `- 暂无日程安排\n`;
                }
                markdown += `\n## 四、下周计划\n\n`;
                markdown += `（请补充下周工作计划）\n`;

                return {
                    success: true,
                    data: { report, markdown },
                    message: `周报已生成：完成${report.summary.completed_tasks}项任务，待办${report.summary.pending_tasks}项`
                };
            } catch (error) {
                console.error('generate_weekly_report error:', error);
                return { success: false, message: '生成周报时出错: ' + error.message };
            }
        }
    },

    // 智能日程建议
    suggest_schedule: {
        description: '分析用户日程，推荐合适的会议时间或提供日程优化建议',
        parameters: ['date', 'duration_minutes'],
        execute: async (params, userId) => {
            try {
                const targetDate = params.date || new Date().toISOString().split('T')[0];
                const duration = params.duration_minutes || 60;

                // 获取当日已有日程
                const schedules = await query(`
          SELECT title, start_time, end_time
          FROM schedules
          WHERE creator_id = $1 AND ${dateColumn('start_time')} = $2
          ORDER BY start_time ASC
        `, [userId, targetDate]);

                // 计算空闲时段 (工作时间 9:00-18:00)
                const workStart = 9 * 60;
                const workEnd = 18 * 60;
                const busySlots = schedules.map(s => ({
                    start: new Date(s.start_time).getHours() * 60 + new Date(s.start_time).getMinutes(),
                    end: new Date(s.end_time).getHours() * 60 + new Date(s.end_time).getMinutes()
                }));

                const freeSlots = [];
                let currentStart = workStart;

                for (const slot of busySlots) {
                    if (slot.start > currentStart && slot.start - currentStart >= duration) {
                        freeSlots.push({
                            start: `${Math.floor(currentStart / 60).toString().padStart(2, '0')}:${(currentStart % 60).toString().padStart(2, '0')}`,
                            end: `${Math.floor(slot.start / 60).toString().padStart(2, '0')}:${(slot.start % 60).toString().padStart(2, '0')}`,
                            duration: slot.start - currentStart
                        });
                    }
                    currentStart = Math.max(currentStart, slot.end);
                }

                if (currentStart < workEnd && workEnd - currentStart >= duration) {
                    freeSlots.push({
                        start: `${Math.floor(currentStart / 60).toString().padStart(2, '0')}:${(currentStart % 60).toString().padStart(2, '0')}`,
                        end: `${Math.floor(workEnd / 60).toString().padStart(2, '0')}:${(workEnd % 60).toString().padStart(2, '0')}`,
                        duration: workEnd - currentStart
                    });
                }

                const suggestions = freeSlots.slice(0, 3).map(slot => ({
                    recommended_time: `${targetDate} ${slot.start}`,
                    available_duration: `${slot.duration}分钟`
                }));

                return {
                    success: true,
                    data: {
                        date: targetDate,
                        existing_schedules: schedules.length,
                        free_slots: freeSlots,
                        suggestions
                    },
                    message: freeSlots.length > 0
                        ? `${targetDate} 有${freeSlots.length}个空闲时段可安排会议`
                        : `${targetDate} 日程较满，建议选择其他日期`
                };
            } catch (error) {
                console.error('suggest_schedule error:', error);
                return { success: false, message: '分析日程时出错: ' + error.message };
            }
        }
    },

    // 任务智能分解
    decompose_task: {
        description: '将复杂任务分解为可执行的子任务，并估算时间',
        parameters: ['task_description', 'complexity'],
        execute: async (params, userId) => {
            try {
                const { task_description, complexity = 'medium' } = params;

                if (!task_description) {
                    return { success: false, message: '请提供任务描述' };
                }

                const complexityConfig = {
                    simple: { count: 3, baseHours: 2 },
                    medium: { count: 5, baseHours: 4 },
                    complex: { count: 8, baseHours: 8 }
                };
                const config = complexityConfig[complexity] || complexityConfig.medium;

                const subtaskTemplates = [
                    { phase: '需求分析', tasks: ['明确目标和范围', '收集相关资料', '确认关键指标'] },
                    { phase: '方案设计', tasks: ['制定实施方案', '评估风险和资源', '确定时间节点'] },
                    { phase: '执行实施', tasks: ['按计划推进', '跟踪进度', '协调资源'] },
                    { phase: '验收总结', tasks: ['成果验收', '问题复盘', '文档归档'] }
                ];

                const decomposition = {
                    original_task: task_description,
                    complexity,
                    estimated_hours: config.baseHours,
                    phases: subtaskTemplates.slice(0, Math.ceil(config.count / 2)).map(phase => ({
                        name: phase.phase,
                        subtasks: phase.tasks.slice(0, Math.ceil(config.count / 4)).map(t => ({
                            title: t,
                            estimated_hours: Math.ceil(config.baseHours / config.count)
                        }))
                    }))
                };

                return {
                    success: true,
                    data: decomposition,
                    message: `任务已分解为${decomposition.phases.length}个阶段，预估${config.baseHours}小时`
                };
            } catch (error) {
                console.error('decompose_task error:', error);
                return { success: false, message: '分解任务时出错: ' + error.message };
            }
        }
    }
};

module.exports = reportTools;
