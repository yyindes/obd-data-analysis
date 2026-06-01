require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { client } = require('../services/clickhouse');

async function test() {
    try {
        console.log('Testing Connection...');
        const ping = await client.query({ query: 'SELECT 1', format: 'JSONEachRow' });
        console.log('ClickHouse is UP:', await ping.json());

        const yearFilter = '1=1';
        const yearLimit = '';

        console.log('Testing Summary Query...');
        const query = `
            SELECT 
                count(DISTINCT vin) as total_vins,
                countIf(DISTINCT vin, collect_time > (SELECT max(collect_time) FROM obd_data.obd_clean_data WHERE ${yearFilter}) - INTERVAL 1 DAY ${yearLimit}) as active_24h,
                avgIf(scr_efficiency, is_valid_nox = 1 AND scr_efficiency >= 0 AND scr_efficiency <= 1) * 100 as avg_efficiency
            FROM obd_data.obd_clean_data
            WHERE toYear(collect_time) = 2024
        `;

        console.log('Executing Query:');
        console.log(query);

        const res = await client.query({ query, format: 'JSONEachRow' });
        console.log('Result:', await res.json());

    } catch (e) {
        console.error('FAIL:', e);
    } finally {
        // process.exit(0);
    }
}
test();
