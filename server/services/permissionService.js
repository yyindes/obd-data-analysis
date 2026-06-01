const { query, queryOne } = require('../db');

/**
 * Permission Service
 * Handles complex permission logic and data scoping
 */

const SCOPE_ALL = 'ALL';
const SCOPE_DEPARTMENT = 'DEPARTMENT';
const SCOPE_SELF = 'SELF';

/**
 * Check if a user has a specific permission
 * @param {object} user - User object from request (must include role and permissions)
 * @param {string} permission - Permission key (e.g., 'project:create')
 * @returns {boolean}
 */
function hasPermission(user, permission) {
    if (user.role === 'superadmin') return true;

    // Admin has most permissions, except specific superadmin ones
    if (user.role === 'admin') {
        if (permission.startsWith('superadmin:')) return false;
        return true; // Admin implies broad access
    }

    const userPerms = (user.permissions || '').split(',').map(p => p.trim());

    // Check exact match
    if (userPerms.includes(permission)) return true;

    // Check wildcard (e.g., 'project:*' or '*')
    if (userPerms.includes('*')) return true;

    const [module] = permission.split(':');
    if (userPerms.includes(`${module}:*`)) return true;

    return false;
}

/**
 * Async check permission by fetching user and role data
 * @param {string} userId
 * @param {string} permission
 * @returns {Promise<boolean>}
 */
async function checkPermission(userId, permission) {
    const user = await queryOne(`
    SELECT u.id, u.role, u.permissions as user_perms, r.permissions as role_perms 
    FROM users u
    LEFT JOIN roles r ON u.role = r.name
    WHERE u.id = $1
  `, [userId]);

    if (!user) return false;

    // normalize permissions
    const uPerms = user.user_perms || '';
    const rPerms = user.role_perms || '';
    // Merge, prioritizing user perms? Or union? Union is safer for "Grant".
    // If we want "Deny", that's complex. Let's assume Union.
    const mergedPerms = [uPerms, rPerms].filter(p => p).join(',');

    const userObj = {
        role: user.role,
        permissions: mergedPerms
    };

    return hasPermission(userObj, permission);
}

/**
 * Get the data scope for a user for a specific resource type
 * Returns what data the user can seeing/managing
 * @param {string} userId 
 * @param {string} resourceType - 'project', 'document', 'user'
 * @returns {Promise<object>} { type: 'ALL' | 'DEPT' | 'SELF', ids: [] }
 */
async function getAccessibleScope(userId, resourceType) {
    // 1. Get User Info with Role
    const user = await queryOne('SELECT id, role, permissions, department_id FROM users WHERE id = $1', [userId]);
    if (!user) return { type: SCOPE_SELF, ids: [userId] }; // Should not happen for logged in user

    // 2. Superadmin / Admin sees all
    if (user.role === 'superadmin' || user.role === 'admin') {
        return { type: SCOPE_ALL };
    }

    // 3. Check explicit "Manage All" permission
    if (hasPermission(user, `${resourceType}:manage_all`) || hasPermission(user, `${resourceType}:*`)) {
        return { type: SCOPE_ALL };
    }

    // 4. Check Managed Departments (Department Manager + Supervisor Config)
    // Department Manager
    const managedDepts = await query('SELECT id FROM departments WHERE manager_id = $1', [userId]);
    let deptIds = managedDepts.map(d => d.id);

    // Supervisor (Extra departments assigned)
    const supervised = await query('SELECT department_id FROM supervisor_departments WHERE user_id = $1', [userId]);
    deptIds = [...deptIds, ...supervised.map(s => s.department_id)];

    // Add own department if they have "view department" permission? 
    // Usually standard users can only see their own tasks/projects or public ones.
    // But if they are manager, they oversee the whole department.

    if (deptIds.length > 0) {
        // Recursively get all sub-department IDs to ensure full visibility
        const allDeptIds = await getAllDepartmentIds([...new Set(deptIds)]);
        return { type: SCOPE_DEPARTMENT, ids: allDeptIds };
    }

    // 5. Default to Self
    return { type: SCOPE_SELF, ids: [userId] };
}

/**
 * Get all descendant department IDs including the given IDs (Recursive)
 * @param {string[]} rootIds 
 * @returns {Promise<string[]>}
 */
async function getAllDepartmentIds(rootIds) {
    if (!rootIds || rootIds.length === 0) return [];

    // Check if recursion is needed. If departments table is small, this is fast.
    const result = await query(`
        WITH RECURSIVE dept_tree AS (
            SELECT id FROM departments WHERE id = ANY($1)
            UNION
            SELECT d.id FROM departments d
            INNER JOIN dept_tree dt ON d.parent_id = dt.id
        )
        SELECT id FROM dept_tree
    `, [rootIds]);

    return result.map(r => r.id);
}

/**
 * Check if user can manage a specific resource (e.g. Project) based on ID and Department
 * @param {string} userId 
 * @param {string} resourceDeptId - Department ID of the resource
 * @param {string} resourceOwnerId - Owner ID of the resource
 * @returns {Promise<boolean>}
 */
async function canManageResource(userId, resourceDeptId, resourceOwnerId) {
    const scope = await getAccessibleScope(userId, 'global'); // General scope check

    if (scope.type === SCOPE_ALL) return true;

    if (scope.type === SCOPE_DEPARTMENT) {
        // Can manage if resource belongs to one of the managed departments
        if (resourceDeptId && scope.ids.includes(resourceDeptId)) return true;
    }

    // Can manage own resources
    if (resourceOwnerId && resourceOwnerId === userId) return true;

    return false;
}

/**
 * Get effective permissions for a user (combining Role + User Specific)
 * @param {string} userId
 * @returns {Promise<string>} Comma-separated permissions
 */
async function getEffectivePermissions(userId) {
    const user = await queryOne(`
    SELECT u.permissions as user_perms, r.permissions as role_perms 
    FROM users u
    LEFT JOIN roles r ON u.role = r.name
    WHERE u.id = $1
  `, [userId]);

    if (!user) return '';

    const uPerms = (user.user_perms || '').split(',').map(p => p.trim()).filter(p => p);
    const rPerms = (user.role_perms || '').split(',').map(p => p.trim()).filter(p => p);

    // Union
    const combined = [...new Set([...uPerms, ...rPerms])];
    return combined.join(',');
}

module.exports = {
    hasPermission,
    checkPermission,
    getEffectivePermissions,
    getAccessibleScope,
    canManageResource,
    SCOPE_ALL,
    SCOPE_DEPARTMENT,
    SCOPE_SELF
};
