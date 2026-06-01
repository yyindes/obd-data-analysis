require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const db = require('../db');

async function main() {
    try {
        await db.initDatabase();
        const result = await db.query('SELECT id, username, role FROM users LIMIT 1');
        console.log('Users found:', result.rows);
        process.exit(0);
    } catch (error) {
        console.error('Failed to get users:', error);
        process.exit(1);
    }
}

main();
