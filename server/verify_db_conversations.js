require('dotenv').config({ path: '../.env' });
const { query, initDatabase } = require('./db');

async function checkUserIds() {
    try {
        console.log('Initializing DB...');
        await initDatabase();

        console.log('Checking distinct user_ids in ai_conversations...');
        const rows = await query('SELECT DISTINCT user_id, count(*) as count FROM ai_conversations GROUP BY user_id');

        console.log('User IDs found:', rows);

        // Also check users table to see what users exist
        try {
            const users = await query('SELECT id, username, real_name FROM users');
            console.log('All Users:', users);
        } catch (e) {
            console.log('Could not table users:', e.message);
        }

        process.exit(0);
    } catch (err) {
        console.error('Error checking DB:', err);
        process.exit(1);
    }
}

checkUserIds();
