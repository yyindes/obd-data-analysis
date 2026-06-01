/**
 * 设备管理工具
 * 包含设备查询、借用等功能
 */

const { query, queryOne, run } = require('../../../db');
const { v4: uuidv4 } = require('uuid');

const equipmentTools = {
    // 获取设备统计
    get_equipment_stats: {
        description: '获取设备统计概览',
        parameters: [],
        execute: async (params, userId) => {
            try {
                const total = (await queryOne('SELECT COUNT(*) as count FROM equipments'))?.count || 0;
                const normal = (await queryOne("SELECT COUNT(*) as count FROM equipments WHERE status = 'normal'"))?.count || 0;
                const borrowed = (await queryOne("SELECT COUNT(*) as count FROM equipments WHERE status = 'borrowed'"))?.count || 0;
                const maintenance = (await queryOne("SELECT COUNT(*) as count FROM equipments WHERE status = 'maintenance'"))?.count || 0;

                return {
                    success: true,
                    data: { total, normal, borrowed, maintenance },
                    message: `设备总数: ${total}，正常: ${normal}，借用中: ${borrowed}，维护中: ${maintenance}`
                };
            } catch (error) {
                console.error('get_equipment_stats error:', error);
                return { success: false, message: '获取设备统计时出错: ' + error.message };
            }
        }
    },

    // 搜索设备
    search_equipment: {
        description: '搜索设备，支持按名称、编码、型号、状态搜索',
        parameters: ['keyword', 'status', 'category_name'],
        execute: async (params, userId) => {
            try {
                let sql = `
          SELECT e.id, e.name, e.code, e.model, e.brand, e.status, e.location,
                 c.name as category_name, u.real_name as custodian_name
          FROM equipments e
          LEFT JOIN equipment_categories c ON e.category_id = c.id
          LEFT JOIN users u ON e.custodian_id = u.id
          WHERE 1=1`;
                const queryParams = [];
                let paramIndex = 1;

                if (params.keyword) {
                    sql += ` AND (e.name ILIKE $${paramIndex} OR e.code ILIKE $${paramIndex} OR e.model ILIKE $${paramIndex})`;
                    queryParams.push(`%${params.keyword}%`);
                    paramIndex++;
                }
                if (params.status) {
                    sql += ` AND e.status = $${paramIndex}`;
                    queryParams.push(params.status);
                    paramIndex++;
                }
                sql += ` ORDER BY e.created_at DESC LIMIT 10`;

                const equipments = await query(sql, queryParams);
                const statusLabels = { normal: '正常', borrowed: '借用中', maintenance: '维护中', scrapped: '已报废' };

                return {
                    success: true,
                    data: equipments.map(e => ({
                        ...e,
                        status_label: statusLabels[e.status] || e.status
                    })),
                    message: `找到 ${equipments.length} 台设备`
                };
            } catch (error) {
                console.error('search_equipment error:', error);
                return { success: false, message: '搜索设备时出错: ' + error.message };
            }
        }
    },

    // 获取我借用的设备
    get_my_borrowed_equipment: {
        description: '获取我当前借用中的设备列表',
        parameters: [],
        execute: async (params, userId) => {
            try {
                const equipments = await query(`
          SELECT e.id, e.name, e.code, e.model, e.brand, e.location,
                 c.name as category_name,
                 eb.borrow_time, eb.expected_return_time, eb.purpose
          FROM equipment_borrows eb
          JOIN equipments e ON eb.equipment_id = e.id
          LEFT JOIN equipment_categories c ON e.category_id = c.id
          WHERE eb.borrower_id = $1 AND eb.status = 'borrowed'
          ORDER BY eb.borrow_time DESC
        `, [userId]);

                return {
                    success: true,
                    data: equipments,
                    message: equipments.length > 0 ? `您当前借用了 ${equipments.length} 台设备` : '您当前没有借用中的设备'
                };
            } catch (error) {
                console.error('get_my_borrowed_equipment error:', error);
                return { success: false, message: '获取借用设备时出错: ' + error.message };
            }
        }
    }
};

module.exports = equipmentTools;
