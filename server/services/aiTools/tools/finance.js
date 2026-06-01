/**
 * Finance/财务管理工具
 * 包含预算、报销、资产查询等功能
 */

const { query, queryOne } = require('../../../db');

const financeTools = {
    // 获取预算概况
    get_budget_overview: {
        description: '获取部门或公司的年度预算使用情况',
        parameters: ['department_id', 'year'],
        execute: async (params, userId) => {
            try {
                const year = params.year || new Date().getFullYear();
                let sql = `
                    SELECT b.year, d.name as department, b.total_amount, b.used_amount, b.status 
                    FROM budgets b
                    LEFT JOIN departments d ON b.department_id = d.id
                    WHERE b.year = $1
                `;
                const queryParams = [year];

                if (params.department_id) {
                    sql += ' AND b.department_id = $2';
                    queryParams.push(params.department_id);
                }

                const budgets = await query(sql, queryParams);
                return {
                    success: true,
                    data: budgets,
                    message: `获取到 ${budgets.length} 条预算记录`
                };
            } catch (error) {
                return { success: false, message: '获取预算失败: ' + error.message };
            }
        }
    },

    // 查询我的报销
    get_my_expenses: {
        description: '查询当前用户的报销记录状态',
        parameters: ['status', 'limit'],
        execute: async (params, userId) => {
            try {
                const limit = params.limit || 5;
                let sql = `SELECT * FROM expenses WHERE applicant_id = $1`;
                const queryParams = [userId];

                if (params.status) {
                    sql += ` AND status = $2`;
                    queryParams.push(params.status);
                }

                sql += ` ORDER BY created_at DESC LIMIT ${limit}`;

                const expenses = await query(sql, queryParams);
                return {
                    success: true,
                    data: expenses,
                    message: `找到 ${expenses.length} 条报销记录`
                };
            } catch (error) {
                return { success: false, message: '查询报销失败: ' + error.message };
            }
        }
    },

    // 查询资产信息
    search_assets: {
        description: '搜索固定资产信息',
        parameters: ['keyword', 'category'],
        execute: async (params, userId) => {
            try {
                let sql = `
                    SELECT a.*, d.name as department_name, u.real_name as keeper_name
                    FROM assets a
                    LEFT JOIN departments d ON a.department_id = d.id
                    LEFT JOIN users u ON a.keeper_id = u.id
                    WHERE 1=1
                `;
                const queryParams = [];

                if (params.keyword) {
                    sql += ` AND (a.name ILIKE $1 OR a.asset_code ILIKE $1)`;
                    queryParams.push(`%${params.keyword}%`);
                }

                sql += ` LIMIT 10`;

                const assets = await query(sql, queryParams);
                return {
                    success: true,
                    data: assets,
                    message: `找到 ${assets.length} 个资产`
                };
            } catch (error) {
                return { success: false, message: '资产搜索失败: ' + error.message };
            }
        }
    }
};

module.exports = financeTools;
