const { initDatabase, query } = require('./db');
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env'), override: true });
const fs = require('fs');

async function checkData() {
    await initDatabase();
    try {
        console.log('--- Checking User: yindes ---');
        // Removed is_system from users query
        const user = await query('SELECT id, username, role, position, permissions FROM users WHERE username = $1', ['yindes']);
        console.log(JSON.stringify(user, null, 2));

        console.log('\n--- Checking Roles ---');
        // Query all columns to see what's actually there
        const roles = await query('SELECT * FROM roles');
        console.log(JSON.stringify(roles, null, 2));

        console.log('\n--- Checking User Roles/Positions ---');
        const userStats = await query('SELECT role, position, COUNT(*) as count FROM users GROUP BY role, position');
        console.log(JSON.stringify(userStats, null, 2));

        fs.writeFileSync('debug_data.json', JSON.stringify({ user, roles, userStats }, null, 2));
    } catch (e) {
        console.error('Error:', e);
    }
    process.exit();
}

checkData().catch(console.error);
