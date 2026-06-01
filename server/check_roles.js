const { initDatabase, query } = require('./db');
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env'), override: true });
const fs = require('fs');

async function checkRoles() {
    await initDatabase();
    try {
        const roles = await query('SELECT * FROM roles');
        fs.writeFileSync('roles_db.json', JSON.stringify(roles, null, 2));
        console.log('Roles saved to roles_db.json');
    } catch (e) {
        console.error('Error querying roles:', e);
    }
    process.exit();
}

checkRoles().catch(console.error);
