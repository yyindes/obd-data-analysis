/**
 * 项目管理工具
 * 包含项目的查询、任务、里程碑、风险等功能
 */

const { query, queryOne, run } = require('../../../db');
const { v4: uuidv4 } = require('uuid');

const projectTools = {
    // 获取项目列表
    get_project_list: {
        description: '获取项目列表，支持按状态、搜索词筛选',
        parameters: ['status', 'search', 'limit'],
        execute: async (params, userId) => {
            try {
                let sql = `
          SELECT p.id, p.name, p.code, p.status, p.priority, p.progress,
                 p.start_date, p.end_date, p.budget,
                 u.real_name as manager_name, d.name as department_name
          FROM projects p
          LEFT JOIN users u ON p.manager_id = u.id
          LEFT JOIN departments d ON p.department_id = d.id
          WHERE 1=1`;
                const queryParams = [];
                let paramIndex = 1;

                if (params.status && params.status !== 'all') {
                    sql += ` AND p.status = $${paramIndex++}`;
                    queryParams.push(params.status);
                }
                if (params.search) {
                    sql += ` AND (p.name ILIKE $${paramIndex} OR p.code ILIKE $${paramIndex})`;
                    queryParams.push(`%${params.search}%`);
                    paramIndex++;
                }
                sql += ` ORDER BY p.updated_at DESC LIMIT ${parseInt(params.limit) || 10}`;

                const projects = await query(sql, queryParams);
                return {
                    success: true,
                    data: projects,
                    message: `找到 ${projects.length} 个项目`
                };
            } catch (error) {
                return { success: false, message: '获取项目列表失败: ' + error.message };
            }
        }
    },

    // 获取项目详情
    get_project_detail: {
        description: '获取指定项目的详细信息，包括成员、任务统计、里程碑',
        parameters: ['project_id', 'project_name'],
        execute: async (params, userId) => {
            try {
                let project = null;
                if (params.project_id) {
                    project = await queryOne(`
            SELECT p.*, u.real_name as manager_name, d.name as department_name
            FROM projects p
            LEFT JOIN users u ON p.manager_id = u.id
            LEFT JOIN departments d ON p.department_id = d.id
            WHERE p.id = $1
          `, [params.project_id]);
                } else if (params.project_name) {
                    project = await queryOne(`
            SELECT p.*, u.real_name as manager_name, d.name as department_name
            FROM projects p
            LEFT JOIN users u ON p.manager_id = u.id
            LEFT JOIN departments d ON p.department_id = d.id
            WHERE p.name ILIKE $1
            LIMIT 1
          `, [`%${params.project_name}%`]);
                }

                if (!project) return { success: false, message: '项目不存在' };

                const taskStats = await queryOne(`
          SELECT COUNT(*) as total,
                 SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
                 SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress
          FROM project_tasks WHERE project_id = $1
        `, [project.id]);

                const members = await query(`
          SELECT u.real_name, u.position, pm.role
          FROM project_members pm
          JOIN users u ON pm.user_id = u.id
          WHERE pm.project_id = $1
        `, [project.id]);

                // [NEW] Finance Stats
                const financeStats = await queryOne(`
                    SELECT COALESCE(SUM(amount), 0) as total_expenses 
                    FROM expenses 
                    WHERE project_id = $1 AND status = 'approved'
                `, [project.id]);
                const totalExpenses = parseFloat(financeStats?.total_expenses || 0);
                const budget = parseFloat(project.budget || 0);

                // [NEW] Risk Analysis
                const riskService = require('../../riskService');
                const risk = await riskService.calculateProjectRisk(project.id);

                return {
                    success: true,
                    data: {
                        ...project,
                        taskStats,
                        members,
                        finance: {
                            totalExpenses,
                            budget,
                            usageRate: budget > 0 ? ((totalExpenses / budget) * 100).toFixed(1) : 0
                        },
                        risk
                    },
                    message: `项目「${project.name}」详情: 进度 ${project.progress}%, 风险评分 ${risk?.score || 0}, 预算使用 ${budget > 0 ? ((totalExpenses / budget) * 100).toFixed(1) : 0}%`
                };
            } catch (error) {
                return { success: false, message: '获取项目详情失败: ' + error.message };
            }
        }
    },

    // 获取项目任务
    get_project_tasks: {
        description: '获取指定项目的任务列表',
        parameters: ['project_id', 'status'],
        execute: async (params, userId) => {
            try {
                if (!params.project_id) return { success: false, message: '请提供项目ID' };

                let sql = `
          SELECT pt.id, pt.name, pt.status, pt.priority, pt.progress,
                 pt.start_date, pt.end_date, u.real_name as assignee_name
          FROM project_tasks pt
          LEFT JOIN users u ON pt.assignee_id = u.id
          WHERE pt.project_id = $1`;
                const queryParams = [params.project_id];

                if (params.status && params.status !== 'all') {
                    sql += ` AND pt.status = $2`;
                    queryParams.push(params.status);
                }
                sql += ` ORDER BY pt.sort_order ASC, pt.created_at DESC LIMIT 20`;

                const tasks = await query(sql, queryParams);
                return {
                    success: true,
                    data: tasks,
                    message: `找到 ${tasks.length} 个项目任务`
                };
            } catch (error) {
                return { success: false, message: '获取项目任务失败: ' + error.message };
            }
        }
    },

    // 获取项目里程碑
    get_project_milestones: {
        description: '获取项目的里程碑列表',
        parameters: ['project_id'],
        execute: async (params, userId) => {
            try {
                if (!params.project_id) return { success: false, message: '请提供项目ID' };

                const milestones = await query(`
          SELECT id, name, description, due_date, status, completed_at
          FROM project_milestones
          WHERE project_id = $1
          ORDER BY due_date ASC
        `, [params.project_id]);

                return {
                    success: true,
                    data: milestones,
                    message: `找到 ${milestones.length} 个里程碑`
                };
            } catch (error) {
                return { success: false, message: '获取里程碑失败: ' + error.message };
            }
        }
    },

    // 获取项目风险
    get_project_risks: {
        description: '获取项目的风险列表',
        parameters: ['project_id'],
        execute: async (params, userId) => {
            try {
                if (!params.project_id) return { success: false, message: '请提供项目ID' };

                const risks = await query(`
          SELECT id, name, description, category, probability, impact, status, mitigation_plan
          FROM project_risks
          WHERE project_id = $1
          ORDER BY CASE impact WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END
        `, [params.project_id]);

                return {
                    success: true,
                    data: risks,
                    message: `找到 ${risks.length} 个风险项`
                };
            } catch (error) {
                return { success: false, message: '获取项目风险失败: ' + error.message };
            }
        }
    },

    // 获取项目依赖风险 (Phase 4)
    get_project_dependency_risk: {
        description: '获取项目的依赖风险评分。分析该项目所依赖的前置项目是否存在延期风险。',
        parameters: ['project_id'],
        execute: async (params, userId) => {
            try {
                if (!params.project_id) return { success: false, message: '请提供项目ID' };
                const riskService = require('../../riskService');
                const depRisk = await riskService.calculateDependencyRisk(params.project_id);

                return {
                    success: true,
                    data: { dependency_risk_score: depRisk },
                    message: depRisk > 0 ? `检测到前置依赖项目存在风险，累计影响分: ${depRisk}` : '前置依赖项目状态稳定'
                };
            } catch (error) {
                return { success: false, message: '计算依赖风险失败: ' + error.message };
            }
        }
    },

    // 获取部门人力瓶颈分析 (Phase 4)
    get_department_resource_bottlenecks: {
        description: '分析指定部门的人力瓶颈情况。识别并推荐可分担任务的空闲成员。',
        parameters: ['department_id'],
        execute: async (params, userId) => {
            try {
                if (!params.department_id) return { success: false, message: '请提供部门ID' };
                const riskService = require('../../riskService');
                const bottlenecks = await riskService.getResourceBottlenecks(params.department_id);

                // Get safe assignees (low load)
                const safeAssignees = await query(`
                    SELECT u.id, u.real_name, COALESCE(SUM(t.estimated_hours), 0) as load
                    FROM users u
                    LEFT JOIN tasks t ON u.id = t.assignee_id AND t.status != 'completed'
                    WHERE u.department_id = $1
                    GROUP BY u.id, u.real_name
                    HAVING COALESCE(SUM(t.estimated_hours), 0) < 20
                    LIMIT 5
                `, [params.department_id]);

                return {
                    success: true,
                    data: { bottlenecks, recommended_backups: safeAssignees },
                    message: bottlenecks.length > 0 ? `识别到 ${bottlenecks.length} 名成员存在过载瓶颈。已为您推荐 ${safeAssignees.length} 名低负荷后备力量。` : '部门人力资源分布健康'
                };
            } catch (error) {
                return { success: false, message: '分析人力瓶颈失败: ' + error.message };
            }
        }
    },


    // 获取项目预测性风险评分 (Phase 3)
    get_project_risk_predictive: {
        description: '获取项目的预测性风险评分。基于剩余工时与团队剩余可用容量的对比。分值 > 1.0 表示存在延期风险。',
        parameters: ['project_id'],
        execute: async (params, userId) => {
            try {
                if (!params.project_id) return { success: false, message: '请提供项目ID' };
                const riskService = require('../../riskService');
                const risk = await riskService.calculateProjectRisk(params.project_id);

                if (!risk) return { success: false, message: '风险评估失败' };

                let warning = '项目处于可控状态';
                if (risk.score > 1.2) warning = '项目存在严重延期风险：剩余工时已显著超过可用容量！';
                else if (risk.score > 1.0) warning = '项目存在潜在延期风险：容量处于紧平衡状态。';

                return {
                    success: true,
                    data: risk,
                    message: `预测评分: ${risk.score}。${warning}`
                };
            } catch (error) {
                return { success: false, message: '计算风险评分失败: ' + error.message };
            }
        }
    },


    // 创建项目任务
    create_project_task: {
        description: '为指定项目创建任务',
        parameters: ['project_id', 'name', 'priority', 'assignee_id', 'start_date', 'end_date', 'estimated_hours'],

        execute: async (params, userId) => {
            try {
                if (!params.project_id || !params.name) {
                    return { success: false, message: '请提供项目ID和任务名称' };
                }

                const id = uuidv4();
                await run(`
          INSERT INTO project_tasks (id, project_id, name, status, priority, assignee_id, start_date, end_date, creator_id, created_at, estimated_hours)
          VALUES ($1, $2, $3, 'pending', $4, $5, $6, $7, $8, NOW(), $9)
        `, [
                    id, params.project_id, params.name,
                    params.priority || 'medium', params.assignee_id || userId,
                    params.start_date || null, params.end_date || null, userId,
                    params.estimated_hours || 0
                ]);


                return {
                    success: true,
                    data: { id, name: params.name },
                    message: `项目任务「${params.name}」已创建`
                };
            } catch (error) {
                return { success: false, message: '创建项目任务失败: ' + error.message };
            }
        }
    }
};

module.exports = projectTools;
