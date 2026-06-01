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
        console.log('Checking year distribution...');
        const yearQuery = `SELECT toYear(collect_time) as y, count() as c FROM obd_data.obd_clean_data GROUP BY y ORDER BY y`;
        const yearRes = await clickhouse.query({ query: yearQuery, format: 'JSONEachRow' });
        console.log('Years:', await yearRes.json());

        console.log('\nRunning Summary Query (Global)...');

        const timeAnchor = `(SELECT max(collect_time) FROM obd_data.obd_clean_data)`;

        const summaryQuery = `
            SELECT 
                count(DISTINCT vin) as total_vins,
                countIf(DISTINCT vin, collect_time > ${timeAnchor} - INTERVAL 1 DAY) as active_24h,
                avgIf(scr_efficiency, scr_nox_input > 0 AND scr_efficiency >= 0 AND scr_efficiency <= 1) * 100 as avg_efficiency
            FROM obd_data.obd_clean_data
        `;

        console.log('Query:', summaryQuery);

        const resultSet = await clickhouse.query({
            query: summaryQuery,
            format: 'JSONEachRow',
        });

        const rows = await resultSet.json();
        console.log('Result:', JSON.stringify(rows, null, 2));

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await clickhouse.close();
    }
}

run();
