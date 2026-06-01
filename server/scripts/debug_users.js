const path = require('path');
require('dotenv').config({
    path: path.join(__dirname, '..', '..', '.env')
});
const db = require('../db');

async function main() {
    try {
        await db.initDatabase();
        const users = await db.query('SELECT id, username, phone, email, role FROM users LIMIT 5');
        console.log(JSON.stringify(users, null, 2));
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}
main();
