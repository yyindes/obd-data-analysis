const path = require('path');
const dotenv = require('dotenv');

// Load from project root .env
const envPath = path.resolve(__dirname, '../../.env');
dotenv.config({ path: envPath });

const { initDatabase, query, closeDatabase } = require('../db');

async function check() {
    try {
        await initDatabase();

        console.log('--- User Info: 尹德生 ---');
        const users = await query("SELECT id, username, real_name, department_id, status FROM users WHERE real_name = '尹德生'");
        if (users.length === 0) {
            console.log('User not found!');
        } else {
            const user = users[0];
            console.log('User:', user);
        }

    } catch (e) {
        console.error('Error:', e);
    } finally {
        await closeDatabase();
    }
}

check();
