
const clickhouseService = require('../services/clickhouse');
const { logger } = require('../services/logger');

async function checkStats() {
    console.log('Connecting to ClickHouse...');
    // Initialize (might be needed if service relies on init)
    // Actually clickhouseService creates client on require, but we need to ensure config is loaded.
    // .env should be loaded by script execution context or we load it here.
    require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });

    const vin = 'LEFAADC28MT093474';
    const range = 'all';

    console.log(`Querying stats for VIN: ${vin}, Range: ${range}`);

    const intervalClause = 'INTERVAL 3650 DAY';

    const query = `
        SELECT 
            toDate(day) as time,
            avgMerge(avg_rpm_state) as avg_rpm,
            avgMerge(avg_speed_state) as avg_speed,
            avgMerge(avg_nox_out_state) as avg_nox_out,
            avgMerge(avg_fuel_rate_state) as avg_fuel_rate,
            avgMerge(avg_torque_state) as avg_torque,
            avgMerge(avg_efficiency_state) * 100 as scr_efficiency,
            countMerge(data_points_state) as data_points
        FROM obd_data.obd_daily_stats
        WHERE vin = '${vin}'
          AND day >= toDate(now() - ${intervalClause})
        GROUP BY time
        ORDER BY time ASC
    `;

    try {
        const resultSet = await clickhouseService.client.query({
            query,
            format: 'JSONEachRow',
        });
        const rows = await resultSet.json();
        console.log(`Returned ${rows.length} rows.`);
        if (rows.length > 0) {
            console.log('First row:', rows[0]);
        } else {
            console.log('No data found in obd_daily_stats.');

            // Fallback: Check raw count
            const rawCount = await clickhouseService.client.query({
                query: `SELECT count() as c FROM obd_data.obd_raw_data WHERE vin = '${vin}'`,
                format: 'JSONEachRow'
            });
            console.log('Raw data count:', await rawCount.json());

            // Check Clean count
            const cleanCount = await clickhouseService.client.query({
                query: `SELECT count() as c FROM obd_data.obd_clean_data WHERE vin = '${vin}'`,
                format: 'JSONEachRow'
            });
            console.log('Clean data count:', await cleanCount.json());
        }
    } catch (err) {
        console.error('Query failed:', err);
    }
}

checkStats();
