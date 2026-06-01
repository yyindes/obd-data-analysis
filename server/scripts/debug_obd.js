const { createClient } = require('@clickhouse/client');
const client = createClient({ host: 'http://localhost:8123', username: 'obd_user', password: 'obd_password_123', database: 'obd_data' });

async function run() {
    const vin = 'LZZ1BXNA3MD864175';
    const range = 'all'; // testing the current user view
    const intervalClause = 'INTERVAL 3650 DAY';
    const granularity = 'toStartOfHour';

    const whereTimeClause = `collect_time > (SELECT max(collect_time) FROM obd_data.obd_clean_data WHERE vin = '${vin}') - ${intervalClause}`;

    const trendQuery = `
        SELECT 
            ${granularity}(collect_time) as time,
            count() as cnt
        FROM obd_data.obd_clean_data
        WHERE vin = '${vin}' AND ${whereTimeClause}
        GROUP BY time ORDER BY time ASC
    `;

    try {
        const rsTrend = await client.query({ query: trendQuery, format: 'JSONEachRow' });
        const trend = await rsTrend.json();
        console.log(`Trend Result Count: ${trend.length}`);
        if (trend.length > 0) {
            console.log('Sample Trend Row:', JSON.stringify(trend[0]));
        }

        const statsQuery = `
            SELECT count() as total_rows
            FROM obd_data.obd_clean_data
            WHERE vin = '${vin}' AND ${whereTimeClause}
        `;
        const rsStats = await client.query({ query: statsQuery, format: 'JSONEachRow' });
        const stats = await rsStats.json();
        console.log(`Stats Query Row Count Check: ${stats[0].total_rows}`);

    } catch (e) {
        console.error('SQL Error:', e);
    } finally {
        process.exit();
    }
}
run();
