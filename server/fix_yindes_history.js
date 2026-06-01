require('dotenv').config({ path: '../.env' });
const { query, run, initDatabase } = require('./db');

async function fixYindes() {
    try {
        await initDatabase();

        console.log("Searching for user 'yindes'...");
        const users = await query("SELECT id, username, real_name FROM users WHERE username = 'yindes'");

        if (!users || users.length === 0) {
            console.log("User 'yindes' NOT found via exact username match.");
            console.log("Trying lax search...");
            const lax = await query("SELECT id, username, real_name FROM users WHERE username LIKE '%yindes%' OR real_name LIKE '%尹德生%'");
            console.log("Lax search results:", lax);

            if (!lax || lax.length === 0) {
                console.error("Could not find user yindes at all.");
                process.exit(1);
            }
            // Use the first one
            var targetUser = lax[0];
        } else {
            var targetUser = users[0];
        }

        console.log(`Target User: ${targetUser.real_name} (${targetUser.username}) -> ID: ${targetUser.id}`);

        // The ID I wrongly assigned to
        const WRONG_ID = 'ce2bfe35-0f07-47b2-8578-44386178c0a9';

        if (targetUser.id === WRONG_ID) {
            console.log("Target user IS the same as the one we moved to. So data should be there.");
            const count = await query('SELECT count(*) as count FROM ai_conversations WHERE user_id = $1', [targetUser.id]);
            console.log(`Current conversation count: ${count[0].count}`);
        } else {
            console.log(`Transferring conversations from ${WRONG_ID} to ${targetUser.id}...`);
            const res = await run('UPDATE ai_conversations SET user_id = $1 WHERE user_id = $2', [targetUser.id, WRONG_ID]);
            console.log(`Transferred ${res} conversations.`);
        }

        process.exit(0);
    } catch (err) {
        console.error('Error:', err);
        process.exit(1);
    }
}

fixYindes();
