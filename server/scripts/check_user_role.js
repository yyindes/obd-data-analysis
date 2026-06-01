const path = require('path');
require('dotenv').config({
    path: path.join(__dirname, '..', '..', '.env')
});
const db = require('../db');

async function main() {
    try {
        await db.initDatabase();
        const user = await db.queryOne(`
      SELECT id, username, real_name, role, permissions, status
      FROM users WHERE username = 'yindes'
    `);
        console.log(JSON.stringify(user, null, 2));
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}
main();
