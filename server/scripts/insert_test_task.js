const { initDatabase, queryOne } = require('../db');
const { v4: uuidv4 } = require('uuid');

async function main() {
    try {
        await initDatabase(); // Initialize DB

        const taskId = uuidv4();
        const userId = '9d605b0a-b7c7-4aad-aedb-964e55cbb26c';

        console.log('Inserting task...');
        const insertRes = await queryOne(`
      INSERT INTO tasks (id, title, description, assignee_id, creator_id, priority, due_date, parent_id)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING seq_num
    `, [taskId, 'Test Task', 'Desc', null, userId, 'medium', null, null]);

        console.log('Insert Result:', insertRes);

        const seqStr = String(insertRes?.seq_num || 0).padStart(4, '0');
        console.log('SeqStr:', seqStr);

        process.exit(0);
    } catch (err) {
        console.error('INSERT Failed:', err);
        process.exit(1);
    }
}

main();
