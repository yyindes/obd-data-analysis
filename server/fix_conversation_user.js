require('dotenv').config({ path: '../.env' });
const { query, run, initDatabase } = require('./db');

async function fixConversations() {
    try {
        console.log('Initializing DB...');
        await initDatabase();

        // Explicitly target the user ID valid in 678 dump
        const targetId = 'ce2bfe35-0f07-47b2-8578-44386178c0a9';

        console.log(`Force targeting User ID: ${targetId}`);

        // Force update all
        const res = await run(
            'UPDATE ai_conversations SET user_id = $1',
            [targetId]
        );

        console.log(`Force updated ${res} conversations to user ${targetId}.`);

        // Also verify
        const check = await query('SELECT count(*) as count FROM ai_conversations WHERE user_id = $1', [targetId]);
        console.log(`Verification count: ${check[0].count}`);

        process.exit(0);
    } catch (err) {
        console.error('Error fixing DB:', err);
        process.exit(1);
    }
}

fixConversations();
