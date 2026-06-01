/**
 * HR/人事管理工具
 * 包含员工档案、考勤、绩效、假期等功能
 */

const { query, queryOne } = require('../../../db');

const hrTools = {
    // 获取员工档案
    get_employee_profile: {
        description: '获取员工的详细档案信息',
        parameters: ['user_id', 'employee_name'],
        execute: async (params, userId) => {
            try {
                let profile = null;
                if (params.user_id) {
                    profile = await queryOne(`
            SELECT ep.*, u.username, u.real_name, u.email, u.phone, u.position, d.name as department_name
            FROM employee_profiles ep
            JOIN users u ON ep.user_id = u.id
            LEFT JOIN departments d ON u.department_id = d.id
            WHERE ep.user_id = $1
          `, [params.user_id]);
                } else if (params.employee_name) {
                    profile = await queryOne(`
            SELECT ep.*, u.username, u.real_name, u.email, u.phone, u.position, d.name as department_name
            FROM employee_profiles ep
            JOIN users u ON ep.user_id = u.id
            LEFT JOIN departments d ON u.department_id = d.id
            WHERE u.real_name ILIKE $1
            LIMIT 1
          `, [`%${params.employee_name}%`]);
                }

                if (!profile) return { success: false, message: '未找到员工档案' };

                return {
                    success: true,
                    data: profile,
                    message: `已获取「${profile.real_name}」的档案`
                };
            } catch (error) {
                return { success: false, message: '获取员工档案失败: ' + error.message };
            }
        }
    },

    // 获取考勤汇总
    get_attendance_summary: {
        description: '获取考勤统计，支持按月份查询',
        parameters: ['user_id', 'year', 'month'],
        execute: async (params, userId) => {
            try {
                const targetUserId = params.user_id || userId;
                const year = params.year || new Date().getFullYear();
                const month = params.month || new Date().getMonth() + 1;

                const summary = await queryOne(`
          SELECT 
            COUNT(*) as total_days,
            SUM(CASE WHEN check_in_status = 'normal' THEN 1 ELSE 0 END) as normal_days,
            SUM(CASE WHEN check_in_status = 'late' THEN 1 ELSE 0 END) as late_days,
            SUM(CASE WHEN check_in_status = 'absent' THEN 1 ELSE 0 END) as absent_days,
            SUM(work_hours) as total_work_hours,
            SUM(overtime_hours) as total_overtime
          FROM attendance_records
          WHERE user_id = $1 AND EXTRACT(YEAR FROM date) = $2 AND EXTRACT(MONTH FROM date) = $3
        `, [targetUserId, year, month]);

                return {
                    success: true,
                    data: { year, month, ...summary },
                    message: `${year}年${month}月考勤统计`
                };
            } catch (error) {
                return { success: false, message: '获取考勤汇总失败: ' + error.message };
            }
        }
    },

    // 获取绩效评估
    get_performance_review: {
        description: '获取绩效考核结果',
        parameters: ['user_id', 'year', 'period'],
        execute: async (params, userId) => {
            try {
                const targetUserId = params.user_id || userId;
                const year = params.year || new Date().getFullYear();

                let sql = `
          SELECT pr.*, u.real_name as reviewer_name
          FROM performance_reviews pr
          LEFT JOIN users u ON pr.reviewer_id = u.id
          WHERE pr.user_id = $1 AND pr.year = $2`;
                const queryParams = [targetUserId, year];

                if (params.period) {
                    sql += ` AND pr.period = $3`;
                    queryParams.push(params.period);
                }
                sql += ` ORDER BY pr.created_at DESC LIMIT 5`;

                const reviews = await query(sql, queryParams);
                return {
                    success: true,
                    data: reviews,
                    message: `找到 ${reviews.length} 条绩效记录`
                };
            } catch (error) {
                return { success: false, message: '获取绩效评估失败: ' + error.message };
            }
        }
    },

    // 获取假期余额
    get_leave_balance: {
        description: '获取当前用户的假期余额（年假、调休等）',
        parameters: [],
        execute: async (params, userId) => {
            try {
                const used = await queryOne(`
          SELECT 
            SUM(CASE WHEN wr.form_data::jsonb->>'leave_type' = '年假' THEN 
                DATE(wr.form_data::jsonb->>'end_date') - DATE(wr.form_data::jsonb->>'start_date') + 1 ELSE 0 END) as annual_used,
            SUM(CASE WHEN wr.form_data::jsonb->>'leave_type' = '调休' THEN 
                DATE(wr.form_data::jsonb->>'end_date') - DATE(wr.form_data::jsonb->>'start_date') + 1 ELSE 0 END) as comp_used
          FROM workflow_requests wr
          JOIN workflow_templates wt ON wr.template_id = wt.id
          WHERE wt.type = 'leave' AND wr.applicant_id = $1 AND wr.status = 'approved'
            AND EXTRACT(YEAR FROM wr.created_at) = EXTRACT(YEAR FROM NOW())
        `, [userId]);

                const annualTotal = 10;
                const annualUsed = parseInt(used?.annual_used) || 0;
                const compUsed = parseInt(used?.comp_used) || 0;

                return {
                    success: true,
                    data: {
                        annual_leave: { total: annualTotal, used: annualUsed, remaining: annualTotal - annualUsed },
                        comp_leave: { used: compUsed }
                    },
                    message: `年假剩余 ${annualTotal - annualUsed} 天`
                };
            } catch (error) {
                return { success: false, message: '获取假期余额失败: ' + error.message };
            }
        }
    }
};

module.exports = hrTools;
