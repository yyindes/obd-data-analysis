const db = require('./db');
require('dotenv').config();

async function test() {
    try {
        console.log('Testing connection...');
        await db.initDatabase();
        console.log('Running query...');
        const type = 'procurement';
        let query = 'SELECT * FROM website_projects';
        let params = [];
        if (type) {
            query += ' WHERE type = $1';
            params.push(type);
        }
        query += ' ORDER BY created_at DESC';

        console.log('SQL:', query);
        console.log('Params:', params);

        const res = await db.query(query, params);
        console.log('Result length:', res.length);
        console.log('Result:', JSON.stringify(res));
    } catch (e) {
        console.error('Error details:', e);
    } finally {
        process.exit(0);
    }
}
test();
