
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), override: true });
const { initDatabase, queryOne, run, closeDatabase } = require('../db');

const TARGET_NAME = '罗磬';

async function main() {
    try {
        await initDatabase();
        console.log(`Looking for user: ${TARGET_NAME}`);

        const user = await queryOne('SELECT * FROM users WHERE real_name = $1', [TARGET_NAME]);

        if (!user) {
            console.log('User not found!');
            return;
        }

        console.log('Current User Details:');
        console.log(`- Username: ${user.username}`);
        console.log(`- Phone: ${user.phone}`);

        if (!user.phone) {
            console.log('Error: User has no phone number to use as username.');
            return;
        }

        if (user.username === user.phone) {
            console.log('Username is already set to phone number.');
            return;
        }

        // Check availability
        const existing = await queryOne('SELECT id FROM users WHERE username = $1 AND id != $2', [user.phone, user.id]);
        if (existing) {
            console.log(`Error: Username ${user.phone} is already taken by another user.`);
            return;
        }

        // Update
        await run('UPDATE users SET username = $1, updated_at = NOW() WHERE id = $2', [user.phone, user.id]);
        console.log(`\nSuccess! Updated username to: ${user.phone}`);

    } catch (err) {
        console.error('Error:', err);
    } finally {
        await closeDatabase();
    }
}

main();
