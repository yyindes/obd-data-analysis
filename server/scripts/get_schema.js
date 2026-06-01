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
        console.log('Fetching Table Schema...');
        const res = await clickhouse.query({
            query: 'SHOW CREATE TABLE obd_data.obd_clean_data',
            format: 'JSONEachRow',
        });
        const rows = await res.json();
        console.log('Schema:', rows[0].statement);

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await clickhouse.close();
    }
}

run();
