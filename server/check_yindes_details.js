require('dotenv').config({ path: '../.env' });
const { query, initDatabase } = require('./db');

async function checkYindesDetails() {
    try {
        await initDatabase();

        console.log("Searching for user 'yindes' or '尹德生'...");
        const users = await query("SELECT id, username, real_name, role FROM users WHERE username = 'yindes' OR real_name LIKE '%尹德生%'");
        console.log('Users found:', JSON.stringify(users, null, 2));

        // Check conversations for EACH found user
        for (const u of users) {
            const c = await query('SELECT count(*) as count FROM ai_conversations WHERE user_id = $1', [u.id]);
            console.log(`User ${u.real_name} (${u.id}) has ${c[0].count} conversations.`);
        }

        process.exit(0);
    } catch (err) {
        console.error('Error:', err);
        process.exit(1);
    }
}

checkYindesDetails();
