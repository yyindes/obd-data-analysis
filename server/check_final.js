require('dotenv').config({ path: '../.env' });
const { query, initDatabase } = require('./db');

async function checkFinal() {
    try {
        await initDatabase();

        // Check User
        const users = await query("SELECT id, username, real_name FROM users WHERE username = 'yindes'");
        if (users.length === 0) { console.log('User yindes missing!'); process.exit(1); }

        const userId = users[0].id;
        console.log(`User: ${users[0].real_name} (${userId})`);

        // Check Conversations
        const convs = await query('SELECT count(*) as count FROM ai_conversations WHERE user_id = $1', [userId]);
        console.log(`Conversations: ${convs[0].count}`);

        if (convs[0].count > 0) {
            const list = await query('SELECT id, title, updated_at FROM ai_conversations WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 3', [userId]);
            console.log('Latest:', list);
        }

        process.exit(0);
    } catch (err) {
        console.error('Error:', err);
        process.exit(1);
    }
}

checkFinal();
