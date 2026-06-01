const path = require('path');
require('dotenv').config({
    path: path.join(__dirname, '..', '.env')
});

const { v4: uuidv4 } = require('uuid');
const { initDatabase, run, closeDatabase } = require('./db');
const { getEffectivePermissions } = require('./services/permissionService');

async function testDynamicRBAC() {
    console.log('🚀 Starting Dynamic RBAC Verification (Internal)...');

    // Initialize DB
    await initDatabase();

    const roleId = uuidv4();
    const userId = uuidv4();
    const roleName = 'test-role-dynamic-' + Date.now();

    try {
        // 1. Create Role with permission 'perm:A'
        console.log(`1. Creating Role: ${roleName} with permissions: 'perm:A'`);
        await run(
            'INSERT INTO roles (id, name, description, permissions) VALUES ($1, $2, $3, $4)',
            [roleId, roleName, 'Test Role', 'perm:A']
        );

        // 2. Create User with this Role and EMPTY permissions
        console.log(`2. Creating User with role ${roleName} and empty permissions`);
        await run(
            `INSERT INTO users (id, username, email, password, role, permissions) 
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [userId, 'test_dynamic', 'test_dynamic@example.com', 'pwd', roleName, '']
        );

        // 3. Check Effective Permissions (Should be 'perm:A')
        let perms = await getEffectivePermissions(userId);
        console.log(`3. Initial Effective Permissions: ${perms}`);

        if (!perms.includes('perm:A')) {
            throw new Error('❌ FAILED: User should inherit perm:A from role');
        }

        // 4. Update Role permissions to 'perm:A,perm:B'
        console.log('4. Updating Role permissions to: perm:A,perm:B');
        await run(
            'UPDATE roles SET permissions = $1 WHERE id = $2',
            ['perm:A,perm:B', roleId]
        );

        // 5. Check Effective Permissions AGAIN (Should be 'perm:A,perm:B')
        perms = await getEffectivePermissions(userId);
        console.log(`5. Updated Effective Permissions: ${perms}`);

        if (!perms.includes('perm:B')) {
            throw new Error('❌ FAILED: User should inherit new perm:B from role dynamically');
        }

        console.log('✅ SUCCESS: Dynamic RBAC is working correctly!');

    } catch (error) {
        console.error('❌ Verification Failed:', error);
    } finally {
        // Cleanup
        console.log('🧹 Cleaning up...');
        await run('DELETE FROM users WHERE id = $1', [userId]);
        await run('DELETE FROM roles WHERE id = $1', [roleId]);
        await closeDatabase();
        process.exit(0);
    }
}

testDynamicRBAC();
