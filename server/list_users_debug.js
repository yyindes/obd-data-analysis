require('dotenv').config({ path: '../.env' });
const { query, initDatabase } = require('./db');

async function listUsers() {
    try {
        await initDatabase();
        console.log('Listing all users:');
        const users = await query('SELECT id, username, real_name, created_at, role FROM users');
        console.log(JSON.stringify(users, null, 2));
        process.exit(0);
    } catch (err) {
        console.error('Error:', err);
        process.exit(1);
    }
}

listUsers();
