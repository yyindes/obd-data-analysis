/**
 * 权限管理模块
 * 工具权限配置和用户权限检查
 */

const { queryOne } = require('../../db');

// 工具权限配置
const TOOL_PERMISSIONS = {
    get_equipment_stats: 'equipment:access',
    search_equipment: 'equipment:access',
    get_equipment_detail: 'equipment:access',
};

// 检查用户权限
const checkUserPermission = async (userId, requiredPermission) => {
    const user = await queryOne('SELECT role, permissions FROM users WHERE id = $1', [userId]);
    if (!user) return false;
    if (user.role === 'admin' || user.role === 'superadmin') return true;

    const permissions = user.permissions || '';
    if (permissions === '*') return true;

    const permList = permissions.split(',').map(p => p.trim());
    for (const perm of permList) {
        if (perm === requiredPermission) return true;
        if (perm.endsWith(':*')) {
            const prefix = perm.slice(0, -1);
            if (requiredPermission.startsWith(prefix)) return true;
        }
    }
    return false;
};

module.exports = {
    TOOL_PERMISSIONS,
    checkUserPermission
};
