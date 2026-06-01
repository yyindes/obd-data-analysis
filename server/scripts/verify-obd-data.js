const { createClient } = require('@clickhouse/client');
const { logger } = require('../services/logger');

const client = createClient({
    url: process.env.CLICKHOUSE_HOST || 'http://127.0.0.1:8123',
    username: process.env.CLICKHOUSE_USER || 'obd_user',
    password: process.env.CLICKHOUSE_PASSWORD || 'obd_password_123',
    database: 'default', // explicit default
});

async function main() {
    try {
        const resultSet = await client.query({
            query: 'SELECT count(*) as count FROM obd_data.obd_raw_data',
            format: 'JSONEachRow',
        });

        const rows = await resultSet.json();
        const count = rows[0].count;

        console.log(`\n================================`);
        console.log(`[ClickHouse Status]`);
        console.log(`Total OBD Records: ${parseInt(count).toLocaleString()}`);
        console.log(`================================\n`);

        process.exit(0);
    } catch (error) {
        console.error('Verification failed:', error);
        process.exit(1);
    }
}

main();
