// Debug script to test OBD overview/dashboard query
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const { createClient } = require('@clickhouse/client');

const client = createClient({
    url: process.env.CLICKHOUSE_HOST || 'http://clickhouse:8123',
    username: process.env.CLICKHOUSE_USER || 'default',
    password: process.env.CLICKHOUSE_PASSWORD || '123456',
    database: 'default'
});

async function test() {
    const vin = 'LEFAADC28MT093474';
    const year = 2024;
    const range = '24h';

    console.log('Testing overview/dashboard query...');
    console.log({ vin, year, range });

    // Step 1: Get max time
    const yearFilter = `AND toYear(collect_time) = ${year}`;
    const maxTimeQuery = `SELECT max(collect_time) as mt FROM obd_data.obd_clean_data WHERE vin = '${vin}' ${yearFilter}`;
    console.log('Max time query:', maxTimeQuery);

    const timeRes = await client.query({ query: maxTimeQuery, format: 'JSONEachRow' });
    const timeRow = (await timeRes.json())[0];
    console.log('Max time result:', timeRow);

    if (!timeRow || !timeRow.mt) {
        console.log('ERROR: No max time found!');
        return;
    }

    const maxTime = new Date(timeRow.mt);
    console.log('Parsed maxTime:', maxTime);

    // Step 2: Calculate time range
    const daysToSub = 1; // 24h
    const startTimeStr = new Date(maxTime.getTime() - daysToSub * 24 * 60 * 60 * 1000).toISOString().replace('T', ' ').substring(0, 19);
    const endTimeStr = maxTime.toISOString().replace('T', ' ').substring(0, 19);

    console.log('Time range:', { startTimeStr, endTimeStr });

    const timeClause = `collect_time > '${startTimeStr}' AND collect_time <= '${endTimeStr}' ${yearFilter}`;

    // Step 3: Run trend query
    const trendQuery = `
        SELECT 
            toStartOfMinute(collect_time) as time,
            round(avg(engine_speed), 0) as avg_rpm,
            round(avg(car_speed), 2) as avg_speed
        FROM obd_data.obd_clean_data
        WHERE vin = '${vin}' AND ${timeClause}
        GROUP BY time ORDER BY time ASC
        LIMIT 5
    `;
    console.log('Trend query:', trendQuery);

    const trendRes = await client.query({ query: trendQuery, format: 'JSONEachRow' });
    const trendRows = await trendRes.json();
    console.log('Trend result count:', trendRows.length);
    console.log('Sample rows:', trendRows.slice(0, 3));

    await client.close();
}

test().catch(console.error);
