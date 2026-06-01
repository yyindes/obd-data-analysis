/**
 * 员工/HR 管理工具
 * 包含员工搜索、部门查询等功能
 */

const { query, queryOne } = require('../../../db');

const employeeTools = {
    // 搜索员工
    search_employees: {
        description: '搜索员工信息，支持按姓名、用户名、部门、职位搜索',
        parameters: ['keyword'],
        execute: async (params, userId) => {
            try {
                const keyword = `%${params.keyword || ''}%`;
                const employees = await query(`
          SELECT u.id, u.username, u.real_name, u.email, u.phone, u.position,
                 d.name as department_name, u.status
          FROM users u
          LEFT JOIN departments d ON u.department_id = d.id
          WHERE u.username ILIKE $1 OR u.real_name ILIKE $1 OR d.name ILIKE $1 OR u.position ILIKE $1
          ORDER BY u.real_name ASC
          LIMIT 10
        `, [keyword]);

                return {
                    success: true,
                    data: employees.map(e => ({
                        id: e.id,
                        username: e.username,
                        real_name: e.real_name || e.username,
                        email: e.email,
                        phone: e.phone,
                        position: e.position,
                        department: e.department_name
                    })),
                    message: employees.length > 0 ? `找到 ${employees.length} 位员工` : '未找到匹配的员工'
                };
            } catch (error) {
                console.error('search_employees error:', error);
                return { success: false, message: '搜索员工时出错: ' + error.message };
            }
        }
    },

    // 获取部门员工
    get_department_employees: {
        description: '获取指定部门的员工列表',
        parameters: ['department_id', 'department_name'],
        execute: async (params, userId) => {
            try {
                let sql = `
          SELECT u.id, u.username, u.real_name, u.email, u.phone, u.position,
                 d.name as department_name
          FROM users u
          LEFT JOIN departments d ON u.department_id = d.id
          WHERE 1=1`;
                const queryParams = [];
                let paramIndex = 1;

                if (params.department_id) {
                    sql += ` AND u.department_id = $${paramIndex}`;
                    queryParams.push(params.department_id);
                    paramIndex++;
                } else if (params.department_name) {
                    sql += ` AND d.name ILIKE $${paramIndex}`;
                    queryParams.push(`%${params.department_name}%`);
                    paramIndex++;
                }

                sql += ` ORDER BY u.real_name ASC LIMIT 20`;

                const employees = await query(sql, queryParams);

                return {
                    success: true,
                    data: employees.map(e => ({
                        id: e.id,
                        username: e.username,
                        real_name: e.real_name || e.username,
                        email: e.email,
                        phone: e.phone,
                        position: e.position,
                        department: e.department_name
                    })),
                    message: `获取了 ${employees.length} 位员工`
                };
            } catch (error) {
                console.error('get_department_employees error:', error);
                return { success: false, message: '获取部门员工时出错: ' + error.message };
            }
        }
    }
};

module.exports = employeeTools;
