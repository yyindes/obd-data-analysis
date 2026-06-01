
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const { initDatabase, query } = require('./db');

async function checkRoles() {
    try {
        await initDatabase();
        const roles = await query('SELECT name, permissions FROM roles');
        console.log(JSON.stringify(roles, null, 2));
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

checkRoles();
