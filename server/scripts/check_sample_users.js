
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), override: true });
const { initDatabase, query, closeDatabase } = require('../db');

async function main() {
    try {
        await initDatabase();
        console.log('Fetching sample users (excluding superadmin)...');

        const users = await query(`
            SELECT real_name, username, phone, role, created_at 
            FROM users 
            WHERE role != 'superadmin' 
            LIMIT 10
        `);

        console.log('Sample Users:');
        users.forEach(u => {
            console.log(`- Name: ${u.real_name}, Username: ${u.username}, Phone: ${u.phone}, Role: ${u.role}`);
        });

    } catch (err) {
        console.error('Error:', err);
    } finally {
        await closeDatabase();
    }
}

main();
