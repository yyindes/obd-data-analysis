const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const { initDatabase, getDatabase, query, closeDatabase } = require('../db');
const { addMemory, searchMemories } = require('../services/memory');
const { initVectorDB } = require('../services/rag');

async function check() {
    try {
        console.log('1. Initializing database...');
        await initDatabase();
        const dbPool = getDatabase();
        console.log('DB Pool initialized:', dbPool ? 'YES' : 'NO');
        if (!dbPool) throw new Error('DB init reported success but pool is null');

        console.log('2. Initializing vector DB...');
        await initVectorDB();

        const userId = 'test-user-id';
        console.log('3. Adding memory: "User prefers dark mode"');
        const addResult = await addMemory(userId, 'User prefers dark mode', 'preference');
        if (!addResult.success) {
            throw new Error(`Add memory failed: ${addResult.error}`);
        }
        console.log('Memory added with ID:', addResult.id);

        console.log('4. Searching memory for "theme preference"...');
        const memories = await searchMemories(userId, 'theme preference');

        console.log('Found memories:', memories);

        if (memories.length > 0 && memories[0].content === 'User prefers dark mode') {
            console.log('✅ Memory verification passed!');
        } else {
            console.log('❌ Memory verification failed');
        }

    } catch (e) {
        console.error('❌ Check Failed:', e);
        process.exit(1);
    }

    // 成功结束
    process.exit(0);
}
check();
