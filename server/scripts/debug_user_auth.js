
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), override: true });
const bcrypt = require('bcryptjs');
const { initDatabase, queryOne, run, closeDatabase } = require('../db');

const TARGET_NAME = '尹德生';
const NEW_PASS = 'cdvept123456';

async function main() {
    try {
        await initDatabase();
        console.log(`Looking for user: ${TARGET_NAME}`);

        const user = await queryOne('SELECT * FROM users WHERE real_name = $1', [TARGET_NAME]);

        if (!user) {
            console.log('User not found!');
            return;
        }

        console.log('User found:');
        console.log(`- ID: ${user.id}`);
        console.log(`- Username: ${user.username}`);
        console.log(`- Real Name: ${user.real_name}`);
        console.log(`- Phone: ${user.phone}`);
        console.log(`- Email: ${user.email}`);
        console.log(`- Current Password Hash: ${user.password ? user.password.substring(0, 20) + '...' : 'NULL'}`);

        // Reset Password
        const hashedPassword = await bcrypt.hash(NEW_PASS, 10);
        await run('UPDATE users SET password = $1, updated_at = NOW() WHERE id = $2', [hashedPassword, user.id]);

        console.log(`\nPassword has been reset to: ${NEW_PASS}`);
        console.log(`Verified new hash start: ${hashedPassword.substring(0, 20)}...`);

    } catch (err) {
        console.error('Error:', err);
    } finally {
        await closeDatabase();
    }
}

main();
