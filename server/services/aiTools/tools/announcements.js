/**
 * 公告管理工具
 * 包含公告查询等功能
 */

const { query } = require('../../../db');

const announcementTools = {
    // 获取公告
    get_announcements: {
        description: '获取最新的公告通知',
        parameters: ['limit'],
        execute: async (params, userId) => {
            try {
                const limit = params.limit || 5;
                const announcements = await query(`
          SELECT a.id, a.title, a.content, a.priority, a.is_top,
                 u.username as publisher, d.name as department,
                 a.created_at
          FROM announcements a
          LEFT JOIN users u ON a.author_id = u.id
          LEFT JOIN departments d ON u.department_id = d.id
          WHERE a.status = 'published'
          ORDER BY a.is_top DESC, a.created_at DESC
          LIMIT $1
        `, [limit]);

                return {
                    success: true,
                    data: announcements.map(a => ({
                        id: a.id,
                        title: a.title,
                        priority: a.priority,
                        publisher: a.publisher,
                        department: a.department,
                        created_at: a.created_at,
                        summary: (a.content || '').substring(0, 150) + '...'
                    })),
                    message: `获取了 ${announcements.length} 条公告`
                };
            } catch (error) {
                console.error('get_announcements error:', error);
                return { success: false, message: '获取公告时出错: ' + error.message };
            }
        }
    }
};

module.exports = announcementTools;
