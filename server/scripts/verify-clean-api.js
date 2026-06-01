const { client } = require('../services/clickhouse');

async function verify() {
    try {
        console.log('🔍 Verifying Clean Data Integration...');

        // 1. Check Row Count in obd_clean_data
        const countResult = await client.query({
            query: 'SELECT count() as total FROM obd_data.obd_clean_data',
            format: 'JSONEachRow'
        });
        const countRows = await countResult.json();
        const total = countRows[0].total;
        console.log(`✅ obd_clean_data Row Count: ${total}`);

        if (total == 0) {
            console.warn('⚠️ Warning: Table is empty. Cleaner might not have finished any batches yet.');
        }

        // 2. Simulate API Query (Analysis for a specific vehicle or fleet)
        // We pick a VIN that we saw being processed in the logs (e.g. one of the first ones)
        // or just query fleet wide for a day that likely has data.
        // The logs showed: "Completed 72946 rows for LEFYEDC26MHNB7199"
        const vin = 'LEFYEDC26MHNB7199';
        console.log(`\n🔍 Testing Aggregation Query for VIN: ${vin}`);

        const query = `
            SELECT 
                formatDateTime(toStartOfDay(collect_time), '%Y-%m-%d') as time_key,
                max(mileage) - min(mileage) as total_distance,
                avg(fuel_rate) as avg_fuel_rate,
                avg(engine_torque) as avg_engine_load,
                avg(nox_out) as avg_nox_out,
                countIf(nox_out > 500) as nox_exceed_count,
                count() as data_points
            FROM obd_data.obd_clean_data
            WHERE vin = '${vin}'
            GROUP BY time_key
            ORDER BY time_key ASC
            LIMIT 5
        `;

        const apiResult = await client.query({
            query,
            format: 'JSONEachRow'
        });
        const apiRows = await apiResult.json();

        console.log('📊 Query Results (First 5 Days):');
        console.table(apiRows);

        if (apiRows.length > 0) {
            console.log('✅ API Query Logic is functional using obd_clean_data.');
        } else {
            console.warn('⚠️ API Query returned no results. Check if data exists for this VIN in clean table.');
        }

        process.exit(0);
    } catch (error) {
        console.error('❌ Verification Failed:', error);
        process.exit(1);
    }
}

verify();
