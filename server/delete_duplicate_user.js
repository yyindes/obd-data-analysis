require('dotenv').config({ path: '../.env' });
const { run, initDatabase } = require('./db');

const USER_A = 'ce2bfe35-0f07-47b2-8578-44386178c0a9'; // Keep (New Supervisor)
const USER_B = '45424657-4a72-4fbe-ac16-30d759f8eb08'; // Merge/Delete (Old Supervisor)

async function mergeAndDelete() {
    try {
        await initDatabase();

        console.log(`Reassigning supervisees from ${USER_B} to ${USER_A}...`);

        const upd = await run('UPDATE users SET supervisor_id = $1 WHERE supervisor_id = $2', [USER_A, USER_B]);
        console.log(`Updated ${upd} users.`);

        console.log(`Deleting duplicate user: ${USER_B}`);
        const res = await run('DELETE FROM users WHERE id = $1', [USER_B]);
        console.log(`Deleted ${res} users.`);

        process.exit(0);
    } catch (err) {
        console.error('Error:', err);
        process.exit(1);
    }
}

mergeAndDelete();
