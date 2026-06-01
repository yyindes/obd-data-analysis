const { createClient } = require('@clickhouse/client');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../..', '.env') });

const clickhouse = createClient({
    url: process.env.CLICKHOUSE_URL || 'http://localhost:8123',
    username: process.env.CLICKHOUSE_USER || 'default',
    password: process.env.CLICKHOUSE_PASSWORD || '',
    database: process.env.CLICKHOUSE_DB || 'obd_data',
});

async function run() {
    try {
        console.log('Testing SAMPLE query...');

        const query = `
            SELECT count() 
            FROM obd_data.obd_clean_data
            SAMPLE 1000000
        `;

        console.log('Query:', query);

        await clickhouse.query({
            query: query,
            format: 'JSONEachRow',
        });

        console.log('SAMPLE query success!');

    } catch (error) {
        console.error('SAMPLE query failed:', error.message);

        // Check table definition
        try {
            const schemaRes = await clickhouse.query({
                query: 'SHOW CREATE TABLE obd_data.obd_clean_data',
                format: 'JSONEachRow'
            });
            console.log('Table Schema:', await schemaRes.json());
        } catch (e) { console.error('Failed to get schema', e); }
    } finally {
        await clickhouse.close();
    }
}

run();
