require('dotenv').config();
const { query } = require('./db');

async function main() {
    try {
        console.log('Checking tables...');
        const tables = await query("SELECT table_name, (SELECT count(*) FROM information_schema.columns WHERE table_name=t.table_name) as cols FROM information_schema.tables t WHERE table_schema='public'");
        console.log('Tables:', tables.map(t => t.table_name).join(', '));

        if (tables.find(t => t.table_name === 'documents')) {
            const count = await query('SELECT count(*) as c FROM documents');
            console.log('Documents count:', count[0].c);
        } else {
            console.log('documents table NOT found');
        }

        const users = await query('SELECT count(*) as c FROM users');
        console.log('Users count:', users[0].c);

    } catch (err) {
        console.error('Error:', err);
    }
}

main();
