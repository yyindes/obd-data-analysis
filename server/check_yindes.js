require('dotenv').config({ path: '../.env' });
const { query, initDatabase } = require('./db');

async function checkYindes() {
    try {
        await initDatabase();

        console.log("Searching for user 'yindes'...");
        const users = await query("SELECT * FROM users WHERE username = 'yindes' OR real_name LIKE '%尹德生%'");
        console.log('Users found:', users);

        if (users && users.length > 0) {
            const userId = users[0].id;
            console.log(`Checking conversations for user ${userId}...`);
            const convs = await query('SELECT count(*) as count FROM ai_conversations WHERE user_id = $1', [userId]);
            console.log(`Conversations count: ${convs[0].count}`);
        } else {
            console.log("User 'yindes' not found.");
        }

        process.exit(0);
    } catch (err) {
        console.error('Error:', err);
        process.exit(1);
    }
}

checkYindes();
