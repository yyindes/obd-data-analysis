require('dotenv').config({ path: '../.env' });
const { query, initDatabase } = require('./db');

const USER_A = 'ce2bfe35-0f07-47b2-8578-44386178c0a9'; // Keep
const USER_B = '45424657-4a72-4fbe-ac16-30d759f8eb08'; // Merge/Delete

async function checkData() {
    try {
        await initDatabase();

        const tables = ['tasks', 'documents', 'schedules', 'ai_conversations', 'projects'];

        console.log('Checking data distribution:');
        console.log(`User A (Keep): ${USER_A}`);
        console.log(`User B (Drop): ${USER_B}`);

        for (const table of tables) {
            const col = (table === 'tasks') ? 'assignee_id' :
                (table === 'documents') ? 'author_id' :
                    (table === 'schedules') ? 'creator_id' :
                        (table === 'projects') ? 'manager_id' : 'user_id';

            const countA = await query(`SELECT count(*) as count FROM ${table} WHERE ${col} = $1`, [USER_A]);
            const countB = await query(`SELECT count(*) as count FROM ${table} WHERE ${col} = $1`, [USER_B]);

            console.log(`${table}: A=${countA[0].count}, B=${countB[0].count}`);
        }

        process.exit(0);
    } catch (err) {
        console.error('Error:', err);
        process.exit(1);
    }
}

checkData();
