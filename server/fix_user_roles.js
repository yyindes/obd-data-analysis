const { initDatabase, query, run } = require('./db');
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env'), override: true });

async function fixRoles() {
    await initDatabase();
    try {
        console.log('--- Fixing User Roles based on Position ---');

        // Mappings: position -> role_code
        const positionToRole = {
            '董事长': 'chairman',
            '总经理': 'gm',
            '副总经理': 'vgm',
            '部长': 'minister',
            '副部长': 'deputy_minister',
            '工作人员': 'user',
            // Legacy handling if needed
            '部门经理': 'manager'
        };

        for (const [pos, role] of Object.entries(positionToRole)) {
            console.log(`Updating users with position '${pos}' to role '${role}'...`);
            // Update users who have this position but NOT the correct role
            // Also ensure we don't accidentally demote 'superadmin' if they happen to have a position set
            const result = await run(`
        UPDATE users 
        SET role = $1, updated_at = NOW() 
        WHERE position = $2 
          AND role != $1 
          AND role != 'superadmin'
          AND role != 'admin' -- maybe protect admin too, but usually admin is separate
      `, [role, pos]);

            // In pg-promise or similar, run usually returns null or result object. 
            // Depending on driver implementation, we might not get rowCount easily from `run` wrapper if it just returns rows.
            // But let's assume it works.
            console.log(`Updated for ${pos}.`);
        }

        // Check stats after update
        const stats = await query('SELECT role, position, COUNT(*) as count FROM users GROUP BY role, position ORDER BY role');
        console.log('\nNew Stats:');
        console.log(JSON.stringify(stats, null, 2));

    } catch (e) {
        console.error('Error:', e);
    }
    process.exit();
}

fixRoles().catch(console.error);
